import { sha256Hex } from './sha256';
import type {
  AuditDossier,
  ChangeRequest,
  ComplianceEvaluation,
  ForgeActionLog,
  ForgeActionName,
  GateCheckResult,
  ReadinessStatus,
  ReviewerProfile,
  SopDocument,
  WorkspaceState,
} from './types';

export const DEFAULT_MAX_SOP_AGE_DAYS = 180;

export function daysBetweenIso(earlierIso: string, laterIso: string): number {
  const earlier = Date.parse(earlierIso);
  const later = Date.parse(laterIso);
  if (Number.isNaN(earlier) || Number.isNaN(later)) {
    return 0;
  }
  return Math.max(0, Math.floor((later - earlier) / (1000 * 60 * 60 * 24)));
}

export function computeDossierHash(
  change: ChangeRequest,
  sops: SopDocument[],
  reviewers: ReviewerProfile[],
  generatedAtIso: string
): string {
  const linkedSops = sops
    .filter((s) => change.linkedSopIds.includes(s.id))
    .map((s) => `${s.code}:${s.version}:${s.lastReviewedIso}:${s.hasDrift}`)
    .sort();
  const checks = change.validationChecks
    .map((c) => `${c.source}:${c.status}:${c.commitHash}`)
    .sort();
  const author = reviewers.find((r) => r.id === change.authorId)?.name ?? change.authorId;
  const approver = change.approverId
    ? reviewers.find((r) => r.id === change.approverId)?.name ?? change.approverId
    : 'unassigned';

  const canonicalPayload = JSON.stringify({
    issueKey: change.issueKey,
    revision: change.revision,
    framework: change.framework,
    riskLevel: change.riskLevel,
    author,
    approver,
    rollbackPlan: change.rollbackPlan.trim(),
    linkedSops,
    linkedControlIds: [...change.linkedControlIds].sort(),
    checks,
    generatedAtIso,
  });

  return sha256Hex(canonicalPayload);
}

export function evaluateChangeCompliance(
  change: ChangeRequest,
  sops: SopDocument[],
  reviewers: ReviewerProfile[],
  nowIso: string = new Date().toISOString(),
  maxSopAgeDays: number = DEFAULT_MAX_SOP_AGE_DAYS
): ComplianceEvaluation {
  const gates: GateCheckResult[] = [];
  const author = reviewers.find((r) => r.id === change.authorId);
  const approver = change.approverId
    ? reviewers.find((r) => r.id === change.approverId)
    : undefined;

  // Gate 1: Separation of Duties
  if (!change.approverId) {
    gates.push({
      id: 'separation_of_duties',
      label: 'Separation of Duties',
      status: 'failed',
      detail: 'No independent QA or Compliance approver assigned.',
      remediationHint: 'Assign an independent reviewer different from the change author.',
    });
  } else if (change.approverId === change.authorId) {
    gates.push({
      id: 'separation_of_duties',
      label: 'Separation of Duties',
      status: 'failed',
      detail: `Self-approval violation: ${author?.name ?? change.authorId} is both author and approver.`,
      remediationHint: 'Reassign approval to an independent QA or Compliance reviewer.',
    });
  } else {
    gates.push({
      id: 'separation_of_duties',
      label: 'Separation of Duties',
      status: 'passed',
      detail: `Independently approved by ${approver?.name ?? change.approverId} (${approver?.role ?? 'Reviewer'}).`,
    });
  }

  // Gate 2: SOP Freshness & Drift
  const linkedSops = sops.filter((s) => change.linkedSopIds.includes(s.id));
  if (linkedSops.length === 0) {
    gates.push({
      id: 'sop_freshness',
      label: 'Confluence SOP Alignment',
      status: 'failed',
      detail: 'No governing Confluence SOP linked to this regulated change.',
      remediationHint: 'Link at least one current SOP from Confluence.',
    });
  } else {
    const staleOrDrifted = linkedSops.filter((sop) => {
      const ageDays = daysBetweenIso(sop.lastReviewedIso, nowIso);
      return sop.hasDrift || ageDays > maxSopAgeDays;
    });

    if (staleOrDrifted.length > 0) {
      const descriptions = staleOrDrifted.map((sop) => {
        const ageDays = daysBetweenIso(sop.lastReviewedIso, nowIso);
        const reasons: string[] = [];
        if (ageDays > maxSopAgeDays) {
          reasons.push(`${ageDays}d since review (limit ${maxSopAgeDays}d)`);
        }
        if (sop.hasDrift) {
          reasons.push('protocol drift flagged');
        }
        return `${sop.code} (${reasons.join(', ')})`;
      });
      gates.push({
        id: 'sop_freshness',
        label: 'Confluence SOP Alignment',
        status: 'failed',
        detail: `Attention needed on ${descriptions.join('; ')}.`,
        remediationHint: 'Confirm SOP review and reconcile flagged drift in Confluence.',
      });
    } else {
      gates.push({
        id: 'sop_freshness',
        label: 'Confluence SOP Alignment',
        status: 'passed',
        detail: `${linkedSops.length} linked SOP${linkedSops.length === 1 ? '' : 's'} current within ${maxSopAgeDays}-day review window.`,
      });
    }
  }

  // Gate 3: Verification Evidence
  const passedChecks = change.validationChecks.filter((c) => c.status === 'passed');
  const failedChecks = change.validationChecks.filter((c) => c.status === 'failed');
  if (failedChecks.length > 0) {
    gates.push({
      id: 'verification_evidence',
      label: 'Verification Evidence',
      status: 'failed',
      detail: `${failedChecks.length} validation check failed (${failedChecks.map((c) => c.name).join(', ')}).`,
      remediationHint: 'Re-run failing validation checks before release clearance.',
    });
  } else if (passedChecks.length === 0) {
    gates.push({
      id: 'verification_evidence',
      label: 'Verification Evidence',
      status: 'failed',
      detail: 'No passed Bitbucket or QA verification evidence attached.',
      remediationHint: 'Attach at least one passing test or verification report.',
    });
  } else {
    gates.push({
      id: 'verification_evidence',
      label: 'Verification Evidence',
      status: 'passed',
      detail: `${passedChecks.length} verified check${passedChecks.length === 1 ? '' : 's'} passed across linked builds.`,
    });
  }

  // Gate 4: Risk Mitigation & Rollback Plan
  const requiresRollback = change.riskLevel === 'High' || change.riskLevel === 'Critical';
  if (requiresRollback && change.rollbackPlan.trim().length < 20) {
    gates.push({
      id: 'risk_mitigation',
      label: 'Risk & Rollback Control',
      status: 'failed',
      detail: `${change.riskLevel}-risk ${change.framework} changes require a verified rollback procedure.`,
      remediationHint: 'Document a concrete rollback procedure (minimum 20 characters).',
    });
  } else {
    gates.push({
      id: 'risk_mitigation',
      label: 'Risk & Rollback Control',
      status: 'passed',
      detail: requiresRollback
        ? `Verified rollback procedure documented for ${change.riskLevel}-risk release.`
        : `${change.riskLevel}-risk change meets baseline mitigation controls.`,
    });
  }

  // Gate 5: Audit Dossier Attestation
  if (!change.dossier) {
    gates.push({
      id: 'audit_dossier',
      label: 'Audit Dossier Attestation',
      status: 'warning',
      detail: 'No SHA-256 Confluence Audit Evidence Pack generated for this revision.',
      remediationHint: 'Generate the tamper-evident Confluence Audit Dossier.',
    });
  } else if (change.dossier.revisionSnapshot !== change.revision) {
    gates.push({
      id: 'audit_dossier',
      label: 'Audit Dossier Attestation',
      status: 'warning',
      detail: `Dossier covers revision v${change.dossier.revisionSnapshot}, but issue is now at v${change.revision}.`,
      remediationHint: 'Regenerate the Audit Dossier to seal the latest revision.',
    });
  } else {
    gates.push({
      id: 'audit_dossier',
      label: 'Audit Dossier Attestation',
      status: 'passed',
      detail: `Sealed revision v${change.revision} (${change.dossier.sha256.slice(0, 12)}…) published to Confluence.`,
    });
  }

  const passedCount = gates.filter((g) => g.status === 'passed').length;
  const failedCount = gates.filter((g) => g.status === 'failed').length;
  const totalCount = gates.length;
  const readinessPercent = Math.round((passedCount / totalCount) * 100);

  let status: ReadinessStatus;
  if (failedCount > 0) {
    status = 'Blocked';
  } else if (passedCount < totalCount) {
    status = 'Needs Review';
  } else {
    status = 'Ready to Ship';
  }

  const blockers = gates
    .filter((g) => g.status !== 'passed')
    .map((g) => `${g.label}: ${g.detail}`);

  return {
    issueKey: change.issueKey,
    status,
    passedCount,
    totalCount,
    readinessPercent,
    gates,
    blockers,
    evaluatedAtIso: nowIso,
  };
}

export function buildAuditDossier(
  change: ChangeRequest,
  sops: SopDocument[],
  reviewers: ReviewerProfile[],
  actorName: string,
  nowIso: string = new Date().toISOString()
): AuditDossier {
  const sha256 = computeDossierHash(change, sops, reviewers, nowIso);
  const title = `Audit Evidence Pack — ${change.issueKey} (${change.framework} · Rev ${change.revision})`;
  const slug = `${change.issueKey.toLowerCase()}-rev-${change.revision}-audit-pack`;
  const linkedSops = sops.filter((s) => change.linkedSopIds.includes(s.id));

  return {
    id: `dos-${change.issueKey.toLowerCase()}-v${change.revision}`,
    confluencePageTitle: title,
    confluenceUrlPath: `/wiki/spaces/COMP/pages/${slug}`,
    generatedAtIso: nowIso,
    generatedBy: actorName,
    sha256,
    revisionSnapshot: change.revision,
    summary: `Tamper-evident ${change.framework} evidence snapshot covering ${linkedSops.length} SOP(s), ${change.validationChecks.length} validation run(s), and ${change.linkedControlIds.length} Teamwork Graph control(s).`,
    controlIds: [...change.linkedControlIds],
  };
}

export interface ActionExecutionOutput {
  nextState: WorkspaceState;
  log: ForgeActionLog;
}

export function executeForgeAction(
  state: WorkspaceState,
  channel: 'Rovo Agent' | 'Atlassian MCP',
  action: ForgeActionName,
  params: Record<string, unknown>,
  nowIso: string = new Date().toISOString()
): ActionExecutionOutput {
  const issueKey = typeof params.issueKey === 'string' ? params.issueKey.toUpperCase() : undefined;
  const changeIndex = issueKey
    ? state.changes.findIndex((c) => c.issueKey.toUpperCase() === issueKey)
    : -1;

  let nextState = state;
  let mutatedState = false;
  let summary = '';
  let responsePayload: Record<string, unknown> = {};

  if (action === 'evaluate_change_compliance') {
    if (changeIndex === -1) {
      summary = `Change request ${issueKey ?? '(missing)'} not found.`;
      responsePayload = { ok: false, error: 'ISSUE_NOT_FOUND', issueKey };
    } else {
      const target = state.changes[changeIndex];
      const evaluation = evaluateChangeCompliance(target, state.sops, state.reviewers, nowIso);
      summary = `${target.issueKey} evaluated: ${evaluation.status} (${evaluation.passedCount}/${evaluation.totalCount} gates passed).`;
      responsePayload = { ok: true, evaluation };
    }
  } else if (action === 'detect_sop_drift') {
    const target = changeIndex !== -1 ? state.changes[changeIndex] : undefined;
    const candidateSops = target
      ? state.sops.filter((s) => target.linkedSopIds.includes(s.id))
      : state.sops;

    const findings = candidateSops.map((sop) => {
      const ageDays = daysBetweenIso(sop.lastReviewedIso, nowIso);
      return {
        code: sop.code,
        title: sop.title,
        version: sop.version,
        ageDays,
        stale: ageDays > DEFAULT_MAX_SOP_AGE_DAYS,
        hasDrift: sop.hasDrift,
        driftSummary: sop.driftSummary ?? null,
      };
    });
    const issueCount = findings.filter((f) => f.stale || f.hasDrift).length;
    summary = `Scanned ${findings.length} Confluence SOP(s); found ${issueCount} requiring attestation or update.`;
    responsePayload = { ok: true, issueKey: target?.issueKey ?? 'ALL', findings };
  } else if (action === 'record_independent_approval') {
    const approverId = typeof params.approverId === 'string' ? params.approverId : '';
    const rationale =
      typeof params.rationale === 'string' && params.rationale.trim().length > 0
        ? params.rationale.trim()
        : 'Verified design controls, test evidence, and regulatory traceability.';
    const reviewer = state.reviewers.find((r) => r.id === approverId);

    if (changeIndex === -1 || !reviewer) {
      summary = 'Missing valid issueKey or reviewer profile for approval.';
      responsePayload = { ok: false, error: 'INVALID_PARAMETERS' };
    } else {
      const target = state.changes[changeIndex];
      if (target.authorId === reviewer.id) {
        summary = `Blocked self-approval: ${reviewer.name} authored ${target.issueKey}.`;
        responsePayload = {
          ok: false,
          error: 'SEPARATION_OF_DUTIES_VIOLATION',
          message: 'Approver must be independent from the change author.',
        };
      } else {
        const updatedChange: ChangeRequest = {
          ...target,
          approverId: reviewer.id,
          approvalRationale: rationale,
          approvedAtIso: nowIso,
          revision: target.revision + 1,
          updatedAtIso: nowIso,
        };
        const nextChanges = [...state.changes];
        nextChanges[changeIndex] = updatedChange;
        nextState = { ...state, changes: nextChanges };
        mutatedState = true;
        const evaluation = evaluateChangeCompliance(
          updatedChange,
          nextState.sops,
          nextState.reviewers,
          nowIso
        );
        summary = `Recorded independent approval by ${reviewer.name} on ${target.issueKey} (now ${evaluation.status}).`;
        responsePayload = {
          ok: true,
          issueKey: target.issueKey,
          approver: reviewer.name,
          revision: updatedChange.revision,
          readinessStatus: evaluation.status,
        };
      }
    }
  } else if (action === 'refresh_sop_attestation') {
    const sopId = typeof params.sopId === 'string' ? params.sopId : '';
    const sopIndex = state.sops.findIndex((s) => s.id === sopId || s.code === sopId);
    if (sopIndex === -1) {
      summary = `SOP ${sopId || '(missing)'} not found.`;
      responsePayload = { ok: false, error: 'SOP_NOT_FOUND' };
    } else {
      const sop = state.sops[sopIndex];
      const nextVersionParts = sop.version.replace(/^v/, '').split('.');
      const minor = Number(nextVersionParts[1] ?? 0) + 1;
      const bumpedVersion = `v${nextVersionParts[0] ?? '1'}.${minor}`;
      const updatedSop: SopDocument = {
        ...sop,
        version: bumpedVersion,
        lastReviewedIso: nowIso,
        hasDrift: false,
        driftSummary: undefined,
      };
      const nextSops = [...state.sops];
      nextSops[sopIndex] = updatedSop;
      nextState = { ...state, sops: nextSops };
      mutatedState = true;
      summary = `Attested ${sop.code} to ${bumpedVersion} and cleared protocol drift.`;
      responsePayload = {
        ok: true,
        sopCode: updatedSop.code,
        newVersion: bumpedVersion,
        reviewedAtIso: nowIso,
      };
    }
  } else if (action === 'generate_audit_dossier') {
    if (changeIndex === -1) {
      summary = `Change request ${issueKey ?? '(missing)'} not found.`;
      responsePayload = { ok: false, error: 'ISSUE_NOT_FOUND' };
    } else {
      const target = state.changes[changeIndex];
      const actorName =
        typeof params.actorName === 'string' && params.actorName.trim()
          ? params.actorName.trim()
          : channel === 'Atlassian MCP'
            ? 'VeriShip MCP Server'
            : 'VeriShip Rovo Compliance Agent';
      const dossier = buildAuditDossier(target, state.sops, state.reviewers, actorName, nowIso);
      const updatedChange: ChangeRequest = {
        ...target,
        dossier,
        updatedAtIso: nowIso,
      };
      const nextChanges = [...state.changes];
      nextChanges[changeIndex] = updatedChange;
      nextState = { ...state, changes: nextChanges };
      mutatedState = true;
      const evaluation = evaluateChangeCompliance(
        updatedChange,
        nextState.sops,
        nextState.reviewers,
        nowIso
      );
      summary = `Published Confluence Audit Dossier for ${target.issueKey} (SHA-256 ${dossier.sha256.slice(0, 12)}…).`;
      responsePayload = {
        ok: true,
        dossier,
        readinessStatus: evaluation.status,
      };
    }
  } else if (action === 'query_teamwork_graph') {
    const frameworkFilter = typeof params.framework === 'string' ? params.framework : undefined;
    const matchedControls = frameworkFilter
      ? state.controls.filter((c) => c.framework === frameworkFilter)
      : state.controls;
    const graphSummary = matchedControls.map((control) => {
      const linkedChanges = state.changes
        .filter((ch) => ch.linkedControlIds.includes(control.id))
        .map((ch) => ch.issueKey);
      return {
        controlCode: control.code,
        framework: control.framework,
        title: control.title,
        synced: control.syncedToTeamworkGraph,
        linkedIssues: linkedChanges,
      };
    });
    summary = `Queried Teamwork Graph: returned ${graphSummary.length} regulatory control node(s).`;
    responsePayload = {
      ok: true,
      connector: 'veriship-compliance-graph-connector',
      nodes: graphSummary,
    };
  }

  const log: ForgeActionLog = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    channel,
    action,
    issueKey,
    executedAtIso: nowIso,
    summary,
    requestPayload: params,
    responsePayload,
    mutatedState,
  };

  return {
    nextState: {
      ...nextState,
      actionLogs: [log, ...nextState.actionLogs].slice(0, 30),
    },
    log,
  };
}
