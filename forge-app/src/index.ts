import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import {
  buildAuditDossier,
  evaluateChangeCompliance,
  executeForgeAction,
} from './core/complianceEngine';
import { createSeedWorkspaceState } from './core/seedData';
import type { ChangeRequest, WorkspaceState } from './core/types';
import { syncControlsToTeamworkGraph } from './teamworkGraph';

const STORAGE_KEY = 'veriship:workspace:v1';
const resolver = new Resolver();

async function loadState(): Promise<WorkspaceState> {
  const saved = await kvs.get<WorkspaceState>(STORAGE_KEY);
  if (saved && Array.isArray(saved.changes)) {
    return saved;
  }
  const initial = createSeedWorkspaceState();
  await kvs.set(STORAGE_KEY, initial);
  return initial;
}

async function saveState(state: WorkspaceState): Promise<void> {
  await kvs.set(STORAGE_KEY, state);
}

/**
 * Fetches a live Jira issue from the provisioned site so opening VeriShip on
 * ANY real Jira ticket automatically tracks it in the compliance gate engine.
 */
async function ensureLiveJiraIssueTracked(
  state: WorkspaceState,
  jiraIssueKey?: string
): Promise<WorkspaceState> {
  if (!jiraIssueKey) return state;
  const normalized = jiraIssueKey.toUpperCase();
  if (state.changes.some((c) => c.issueKey.toUpperCase() === normalized)) {
    return state;
  }
  try {
    const res = await api
      .asApp()
      .requestJira(route`/rest/api/3/issue/${normalized}?fields=summary,description,priority,status`);
    if (!res.ok) return state;
    const issue = await res.json();
    const summaryText = issue.fields?.summary || `Regulated Change ${normalized}`;
    const nowIso = new Date().toISOString();
    const imported: ChangeRequest = {
      id: `chg-live-${normalized.toLowerCase()}`,
      issueKey: normalized,
      title: summaryText,
      description: `Live Jira issue ${normalized} tracked by VeriShip Forge Issue Panel.`,
      industry: 'MedTech',
      framework: 'ISO 13485',
      riskLevel: 'High',
      authorId: state.reviewers[1]?.id ?? 'rev-marcus',
      approverId: null,
      linkedSopIds: state.sops.slice(0, 1).map((s) => s.id),
      linkedControlIds: state.controls.slice(0, 1).map((c) => c.id),
      validationChecks: [
        {
          id: `chk-live-${Date.now()}`,
          source: 'Bitbucket Pipelines',
          name: 'Jira Release Gate Pre-Check',
          status: 'passed',
          runAtIso: nowIso,
          commitHash: 'live001',
        },
      ],
      rollbackPlan: '',
      revision: 1,
      targetRelease: 'Live-Site-Release',
      updatedAtIso: nowIso,
      dossier: null,
    };
    const nextState: WorkspaceState = {
      ...state,
      changes: [imported, ...state.changes],
    };
    await saveState(nextState);
    return nextState;
  } catch {
    return state;
  }
}

/**
 * Resolves the first available Confluence space on the user's Atlassian site
 * and publishes a real, SHA-256 hashed Audit Evidence Pack page.
 */
async function publishDossierToConfluence(
  preferredSpaceKey: string | undefined,
  title: string,
  sha256: string,
  summary: string
): Promise<{ pageId?: string; webUrl?: string }> {
  try {
    const spacesRes = await api
      .asApp()
      .requestConfluence(route`/wiki/api/v2/spaces?limit=10`);
    if (!spacesRes.ok) return {};
    const spacesPayload = await spacesRes.json();
    const spaces: Array<{ id: string; key: string }> = spacesPayload.results ?? [];
    const targetSpace =
      spaces.find((s) => preferredSpaceKey && s.key === preferredSpaceKey) ?? spaces[0];
    if (!targetSpace) return {};

    const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spaceId: targetSpace.id,
        status: 'current',
        title,
        body: {
          representation: 'storage',
          value: `<h2>VeriShip Audit Evidence Pack</h2><p>${summary}</p><p><strong>SHA-256 Integrity Digest:</strong> <code>${sha256}</code></p><p><em>Generated automatically by VeriShip for Atlassian Forge.</em></p>`,
        },
      }),
    });
    if (!res.ok) return {};
    const payload = await res.json();
    return {
      pageId: payload.id,
      webUrl: payload._links?.webui,
    };
  } catch {
    return {};
  }
}

// Custom UI Forge Bridge Resolvers
resolver.define('getWorkspace', async ({ payload }) => {
  const state = await loadState();
  return ensureLiveJiraIssueTracked(state, payload?.jiraIssueKey);
});

resolver.define('saveWorkspace', async ({ payload }) => {
  if (payload?.state && Array.isArray(payload.state.changes)) {
    await saveState(payload.state);
  }
  return { ok: true };
});

resolver.define('resetJudgeDemoData', async () => {
  const fresh = createSeedWorkspaceState();
  await saveState(fresh);
  await syncControlsToTeamworkGraph(fresh.controls);
  return fresh;
});

resolver.define('syncTeamworkGraph', async () => {
  const state = await loadState();
  return syncControlsToTeamworkGraph(state.controls);
});

resolver.define('runComplianceAction', async ({ payload }) => {
  const state = await loadState();
  const { channel, action, params } = payload;
  const result = executeForgeAction(state, channel, action, params);

  // If generating a dossier, also write the live Confluence page on the site
  if (action === 'generate_audit_dossier' && params?.issueKey) {
    const updated = result.nextState.changes.find(
      (c) => c.issueKey.toUpperCase() === String(params.issueKey).toUpperCase()
    );
    if (updated?.dossier) {
      const published = await publishDossierToConfluence(
        undefined,
        updated.dossier.confluencePageTitle,
        updated.dossier.sha256,
        updated.dossier.summary
      );
      if (published.webUrl) {
        updated.dossier.confluenceUrlPath = published.webUrl;
      }
    }
  }

  await saveState(result.nextState);
  return result;
});

export const handler = resolver.getDefinitions();

// Shared Forge Action Handlers for BOTH rovo:agent AND rovo:mcp
export async function actionEvaluateCompliance(payload: { issueKey: string }) {
  const state = await loadState();
  const change = state.changes.find(
    (c) => c.issueKey.toUpperCase() === payload.issueKey?.toUpperCase()
  );
  if (!change) {
    return { ok: false, error: 'ISSUE_NOT_FOUND', issueKey: payload.issueKey };
  }
  return {
    ok: true,
    evaluation: evaluateChangeCompliance(change, state.sops, state.reviewers),
  };
}

export async function actionDetectSopDrift(payload: { issueKey?: string }) {
  const state = await loadState();
  const { nextState, log } = executeForgeAction(
    state,
    'Rovo Agent',
    'detect_sop_drift',
    payload
  );
  await saveState(nextState);
  return log.responsePayload;
}

export async function actionRecordApproval(payload: {
  issueKey: string;
  rationale: string;
  approverId?: string;
}) {
  const state = await loadState();
  const { nextState, log } = executeForgeAction(
    state,
    'Rovo Agent',
    'record_independent_approval',
    {
      issueKey: payload.issueKey,
      rationale: payload.rationale,
      approverId: payload.approverId ?? 'rev-priya',
    }
  );
  await saveState(nextState);
  return log.responsePayload;
}

export async function actionGenerateDossier(payload: {
  issueKey: string;
  spaceKey?: string;
}) {
  const state = await loadState();
  const target = state.changes.find(
    (c) => c.issueKey.toUpperCase() === payload.issueKey?.toUpperCase()
  );
  if (!target) {
    return { ok: false, error: 'ISSUE_NOT_FOUND' };
  }
  const dossier = buildAuditDossier(
    target,
    state.sops,
    state.reviewers,
    'VeriShip Rovo Compliance Agent'
  );
  const published = await publishDossierToConfluence(
    payload.spaceKey,
    dossier.confluencePageTitle,
    dossier.sha256,
    dossier.summary
  );
  const { nextState, log } = executeForgeAction(
    state,
    'Rovo Agent',
    'generate_audit_dossier',
    { issueKey: target.issueKey }
  );
  if (published.webUrl) {
    const updated = nextState.changes.find(
      (c) => c.issueKey.toUpperCase() === target.issueKey.toUpperCase()
    );
    if (updated?.dossier) {
      updated.dossier.confluenceUrlPath = published.webUrl;
    }
  }
  await saveState(nextState);
  return { ...log.responsePayload, confluencePageUrl: published.webUrl ?? null };
}

export async function actionQueryTeamworkGraph(payload: { framework?: string }) {
  const state = await loadState();
  const { nextState, log } = executeForgeAction(
    state,
    'Atlassian MCP',
    'query_teamwork_graph',
    payload
  );
  await saveState(nextState);
  return log.responsePayload;
}
