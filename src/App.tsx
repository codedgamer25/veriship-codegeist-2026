import { useEffect, useState } from 'react';
import {
  Bot,
  ClipboardCheck,
  Code2,
  Database,
  GitBranch,
  Layers,
  Menu,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  detectForgeContext,
  fetchWorkspaceState,
  loadLocalWorkspace,
  resetWorkspaceToDemo,
  runBridgeAction,
  syncWorkspaceState,
} from './core/forgeClient';
import { SEED_REFERENCE_NOW_ISO } from './core/seedData';
import type {
  ChangeRequest,
  ForgeActionName,
  RegulatoryControl,
  WorkspaceState,
} from './core/types';
import { ChangeQueueView } from './components/ChangeQueueView';
import { IssueComplianceView } from './components/IssueComplianceView';
import { TeamworkGraphView } from './components/TeamworkGraphView';
import { RovoMcpConsoleView } from './components/RovoMcpConsoleView';
import { ForgeDeployView } from './components/ForgeDeployView';
import { NewChangeModal } from './components/NewChangeModal';

type NavTab = 'queue' | 'issue' | 'graph' | 'agent' | 'deploy';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(loadLocalWorkspace);
  const [inForge, setInForge] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('queue');
  const [selectedIssueKey, setSelectedIssueKey] = useState<string>(
    () => workspace.changes[0]?.issueKey ?? 'MED-418'
  );
  const [showNewModal, setShowNewModal] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Detect Atlassian Forge Custom UI runtime (Jira Issue Panel / Project Page)
  useEffect(() => {
    let active = true;
    (async () => {
      const ctx = await detectForgeContext();
      if (!active || !ctx.inForge) return;
      setInForge(true);
      const remoteState = await fetchWorkspaceState(true, ctx.jiraIssueKey);
      if (!active) return;
      setWorkspace(remoteState);
      if (ctx.jiraIssueKey) {
        setSelectedIssueKey(ctx.jiraIssueKey.toUpperCase());
        setActiveTab('issue');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const showTransientNotice = (message: string) => {
    setNotice(message);
  };

  const selectedChange =
    workspace.changes.find((c) => c.issueKey === selectedIssueKey) ??
    workspace.changes[0] ??
    null;

  const navigateTab = (tab: NavTab) => {
    setActiveTab(tab);
    setNotice(null);
    setMobileNavOpen(false);
  };

  const handleSelectIssue = (issueKey: string) => {
    setSelectedIssueKey(issueKey);
    navigateTab('issue');
  };

  const handleAssignApprover = async (
    issueKey: string,
    approverId: string,
    rationale: string
  ) => {
    const { nextState, log } = await runBridgeAction(
      inForge,
      workspace,
      'Rovo Agent',
      'record_independent_approval',
      { issueKey, approverId, rationale }
    );
    setWorkspace(nextState);
    showTransientNotice(log.summary);
  };

  const handleRefreshSop = async (sopId: string) => {
    const { nextState, log } = await runBridgeAction(
      inForge,
      workspace,
      'Rovo Agent',
      'refresh_sop_attestation',
      { sopId }
    );
    setWorkspace(nextState);
    showTransientNotice(log.summary);
  };

  const handleSaveRollbackPlan = (issueKey: string, rollbackPlan: string) => {
    const nowIso = new Date().toISOString();
    const nextState: WorkspaceState = {
      ...workspace,
      changes: workspace.changes.map((chg) =>
        chg.issueKey === issueKey
          ? {
              ...chg,
              rollbackPlan,
              revision: chg.revision + 1,
              updatedAtIso: nowIso,
            }
          : chg
      ),
    };
    setWorkspace(nextState);
    void syncWorkspaceState(inForge, nextState);
    showTransientNotice(`Updated verified rollback procedure on ${issueKey}.`);
  };

  const handlePassValidationCheck = (issueKey: string, checkId: string) => {
    const nowIso = new Date().toISOString();
    const nextState: WorkspaceState = {
      ...workspace,
      changes: workspace.changes.map((chg) =>
        chg.issueKey === issueKey
          ? {
              ...chg,
              revision: chg.revision + 1,
              updatedAtIso: nowIso,
              validationChecks: chg.validationChecks.map((chk) =>
                chk.id === checkId ? { ...chk, status: 'passed', runAtIso: nowIso } : chk
              ),
            }
          : chg
      ),
    };
    setWorkspace(nextState);
    void syncWorkspaceState(inForge, nextState);
    showTransientNotice(`Recorded passing validation re-run on ${issueKey}.`);
  };

  const handleGenerateDossier = async (issueKey: string) => {
    const { nextState, log } = await runBridgeAction(
      inForge,
      workspace,
      'Rovo Agent',
      'generate_audit_dossier',
      { issueKey }
    );
    setWorkspace(nextState);
    showTransientNotice(log.summary);
  };

  const handleExecuteConsoleAction = async (
    channel: 'Rovo Agent' | 'Atlassian MCP',
    action: ForgeActionName,
    params: Record<string, unknown>
  ) => {
    const { nextState, log } = await runBridgeAction(
      inForge,
      workspace,
      channel,
      action,
      params
    );
    setWorkspace(nextState);
    showTransientNotice(log.summary);
  };

  const handleAddControl = (
    controlInput: Omit<RegulatoryControl, 'id' | 'syncedToTeamworkGraph' | 'lastSyncedIso'>
  ) => {
    const newControl: RegulatoryControl = {
      ...controlInput,
      id: `ctrl-${Date.now()}`,
      syncedToTeamworkGraph: true,
      lastSyncedIso: new Date().toISOString(),
    };
    const nextState: WorkspaceState = {
      ...workspace,
      controls: [...workspace.controls, newControl],
    };
    setWorkspace(nextState);
    void syncWorkspaceState(inForge, nextState);
    showTransientNotice(`Synced ${newControl.code} into Teamwork Graph.`);
  };

  const handleCreateChange = (newChange: ChangeRequest) => {
    const nextState: WorkspaceState = {
      ...workspace,
      changes: [newChange, ...workspace.changes],
    };
    setWorkspace(nextState);
    void syncWorkspaceState(inForge, nextState);
    setSelectedIssueKey(newChange.issueKey);
    setShowNewModal(false);
    setActiveTab('queue');
    showTransientNotice(`Created regulated change request ${newChange.issueKey}.`);
  };

  const handleLoadDemoData = async () => {
    const fresh = await resetWorkspaceToDemo(inForge);
    setWorkspace(fresh);
    setSelectedIssueKey(fresh.changes[0].issueKey);
    setActiveTab('queue');
    showTransientNotice('Loaded MedTech, Healthcare, and FinTech judge demo dataset.');
  };

  const handleClearWorkspace = () => {
    const cleared: WorkspaceState = {
      ...workspace,
      changes: [],
      actionLogs: [],
    };
    setWorkspace(cleared);
    void syncWorkspaceState(inForge, cleared);
    setActiveTab('queue');
    showTransientNotice('Cleared workspace queue. Click Load Judge Demo Data anytime to restore.');
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Layers }> = [
    { id: 'queue', label: 'Change Control', icon: Layers },
    { id: 'issue', label: 'Issue Gate Panel', icon: ClipboardCheck },
    { id: 'graph', label: 'Teamwork Graph', icon: GitBranch },
    { id: 'agent', label: 'Rovo & MCP Console', icon: Bot },
    { id: 'deploy', label: 'Forge Deploy Kit', icon: Code2 },
  ];

  const breadcrumbLabel = (() => {
    switch (activeTab) {
      case 'queue':
        return 'Change Control Queue';
      case 'issue':
        return selectedChange ? `Issue Gate / ${selectedChange.issueKey}` : 'Issue Gate Panel';
      case 'graph':
        return 'Teamwork Graph Explorer';
      case 'agent':
        return 'Rovo Agent & Atlassian MCP';
      case 'deploy':
        return 'Forge Deploy Kit';
    }
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateTab('queue');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
          >
            VeriShip
          </a>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-[#0052CC]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200 p-4">
        <button
          type="button"
          onClick={handleLoadDemoData}
          className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <Database className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          Load Judge Demo Data
        </button>
        <button
          type="button"
          onClick={handleClearWorkspace}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Clear Workspace
        </button>
      </div>
    </div>
  );

  return (
    <div id="top" className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop fixed 256px sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">VeriShip</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-900">{breadcrumbLabel}</h1>
            </nav>
          </div>

          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052CC] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0747A6] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Change Request
          </button>
        </header>

        {/* Visible single-row tab bar for tablet & split-screen preview viewports (<1024px) */}
        <nav
          aria-label="Workspace sections"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-blue-50 text-[#0052CC]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-6 lg:px-8 lg:py-8">
          {notice && (
            <div
              role="status"
              className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'queue' && (
            <ChangeQueueView
              changes={workspace.changes}
              sops={workspace.sops}
              reviewers={workspace.reviewers}
              referenceNowIso={SEED_REFERENCE_NOW_ISO}
              onSelectIssue={handleSelectIssue}
              onOpenNewModal={() => setShowNewModal(true)}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeTab === 'issue' &&
            (selectedChange ? (
              <IssueComplianceView
                change={selectedChange}
                sops={workspace.sops}
                controls={workspace.controls}
                reviewers={workspace.reviewers}
                referenceNowIso={SEED_REFERENCE_NOW_ISO}
                onBackToQueue={() => setActiveTab('queue')}
                onAssignApprover={handleAssignApprover}
                onRefreshSop={handleRefreshSop}
                onSaveRollbackPlan={handleSaveRollbackPlan}
                onPassValidationCheck={handlePassValidationCheck}
                onGenerateDossier={handleGenerateDossier}
              />
            ) : (
              <section className="rounded-lg border border-slate-200 bg-white p-10 text-center">
                <h2 className="text-base font-semibold text-slate-900">
                  No change request selected
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Load the demo scenario or create a regulated change request to inspect its Jira
                  compliance gates.
                </p>
                <button
                  type="button"
                  onClick={handleLoadDemoData}
                  className="mt-4 rounded-lg bg-[#0052CC] px-4 py-2 text-sm font-medium text-white hover:bg-[#0747A6]"
                >
                  Load Judge Demo Data
                </button>
              </section>
            ))}

          {activeTab === 'graph' && (
            <TeamworkGraphView
              changes={workspace.changes}
              sops={workspace.sops}
              controls={workspace.controls}
              reviewers={workspace.reviewers}
              referenceNowIso={SEED_REFERENCE_NOW_ISO}
              onAddControl={handleAddControl}
              onOpenIssue={handleSelectIssue}
            />
          )}

          {activeTab === 'agent' && (
            <RovoMcpConsoleView
              changes={workspace.changes}
              sops={workspace.sops}
              reviewers={workspace.reviewers}
              actionLogs={workspace.actionLogs}
              onExecuteAction={handleExecuteConsoleAction}
            />
          )}

          {activeTab === 'deploy' && <ForgeDeployView />}
        </main>
      </div>

      {showNewModal && (
        <NewChangeModal
          existingKeys={workspace.changes.map((c) => c.issueKey)}
          reviewers={workspace.reviewers}
          sops={workspace.sops}
          controls={workspace.controls}
          onClose={() => setShowNewModal(false)}
          onCreate={handleCreateChange}
        />
      )}
    </div>
  );
}
