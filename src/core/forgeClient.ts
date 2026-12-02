import { executeForgeAction } from './complianceEngine';
import { createSeedWorkspaceState } from './seedData';
import type { ForgeActionLog, ForgeActionName, WorkspaceState } from './types';

const LOCAL_STORAGE_KEY = 'veriship:workspace:v1';

type ForgeBridgeModule = typeof import('@forge/bridge');

let cachedBridge: ForgeBridgeModule | null = null;

async function getBridgeIfAvailable(): Promise<ForgeBridgeModule | null> {
  if (cachedBridge) return cachedBridge;
  if (typeof window === 'undefined') return null;

  // @forge/bridge throws BridgeAPIError at module evaluation time unless
  // Atlassian Forge's Custom UI host injected window.__bridge.
  const hasForgeHost =
    '__bridge' in window && Boolean((window as unknown as { __bridge?: unknown }).__bridge);
  if (!hasForgeHost) {
    return null;
  }

  try {
    cachedBridge = await import('@forge/bridge');
    return cachedBridge;
  } catch {
    return null;
  }
}

export interface ForgeRuntimeContext {
  inForge: boolean;
  moduleKey?: string;
  jiraIssueKey?: string;
  siteUrl?: string;
}

export async function detectForgeContext(): Promise<ForgeRuntimeContext> {
  const bridge = await getBridgeIfAvailable();
  if (!bridge) {
    return { inForge: false };
  }

  try {
    const context = (await Promise.race([
      bridge.view.getContext(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ])) as {
      moduleKey?: string;
      siteUrl?: string;
      extension?: { issue?: { key?: string } };
    } | null;

    if (context && context.moduleKey) {
      return {
        inForge: true,
        moduleKey: context.moduleKey,
        jiraIssueKey: context.extension?.issue?.key,
        siteUrl: context.siteUrl,
      };
    }
  } catch {
    // Outside Forge runtime; continue in standalone preview mode
  }
  return { inForge: false };
}

export function loadLocalWorkspace(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.changes) && Array.isArray(parsed.sops)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to deterministic seed state
  }
  return createSeedWorkspaceState();
}

export function persistLocalWorkspace(state: WorkspaceState): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function unwrapInvoke<T>(raw: unknown): T | null {
  if (!raw || typeof raw !== 'object') return null;
  if ('data' in raw && (raw as { data?: unknown }).data) {
    return (raw as { data: T }).data;
  }
  return raw as T;
}

export async function fetchWorkspaceState(
  inForge: boolean,
  jiraIssueKey?: string
): Promise<WorkspaceState> {
  if (inForge) {
    const bridge = await getBridgeIfAvailable();
    if (bridge) {
      try {
        const raw = await bridge.invoke<WorkspaceState>('getWorkspace', {
          jiraIssueKey,
        });
        const remote = unwrapInvoke<WorkspaceState>(raw);
        if (remote && Array.isArray(remote.changes)) {
          return remote;
        }
      } catch {
        // Fallback to local state if resolver unavailable
      }
    }
  }
  return loadLocalWorkspace();
}

export async function syncWorkspaceState(
  inForge: boolean,
  state: WorkspaceState
): Promise<void> {
  persistLocalWorkspace(state);
  if (inForge) {
    const bridge = await getBridgeIfAvailable();
    if (bridge) {
      try {
        await bridge.invoke('saveWorkspace', { state });
      } catch {
        // Non-fatal
      }
    }
  }
}

export async function runBridgeAction(
  inForge: boolean,
  currentState: WorkspaceState,
  channel: 'Rovo Agent' | 'Atlassian MCP',
  action: ForgeActionName,
  params: Record<string, unknown>
): Promise<{ nextState: WorkspaceState; log: ForgeActionLog }> {
  if (inForge) {
    const bridge = await getBridgeIfAvailable();
    if (bridge) {
      try {
        const raw = await bridge.invoke<{
          nextState: WorkspaceState;
          log: ForgeActionLog;
        }>('runComplianceAction', { channel, action, params });
        const remoteResult = unwrapInvoke<{
          nextState: WorkspaceState;
          log: ForgeActionLog;
        }>(raw);
        if (remoteResult?.nextState && remoteResult?.log) {
          persistLocalWorkspace(remoteResult.nextState);
          return remoteResult;
        }
      } catch {
        // Fall back to deterministic local engine
      }
    }
  }
  const localResult = executeForgeAction(
    currentState,
    channel,
    action,
    params,
    new Date().toISOString()
  );
  persistLocalWorkspace(localResult.nextState);
  return localResult;
}

export async function resetWorkspaceToDemo(inForge: boolean): Promise<WorkspaceState> {
  if (inForge) {
    const bridge = await getBridgeIfAvailable();
    if (bridge) {
      try {
        const raw = await bridge.invoke<WorkspaceState>('resetJudgeDemoData');
        const remote = unwrapInvoke<WorkspaceState>(raw);
        if (remote && Array.isArray(remote.changes)) {
          persistLocalWorkspace(remote);
          return remote;
        }
      } catch {
        // Fall back to local seed
      }
    }
  }
  const fresh = createSeedWorkspaceState();
  persistLocalWorkspace(fresh);
  return fresh;
}
