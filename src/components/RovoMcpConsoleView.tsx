import { useState } from 'react';
import { Play, Terminal } from 'lucide-react';
import type {
  ChangeRequest,
  ForgeActionLog,
  ForgeActionName,
  ReviewerProfile,
  SopDocument,
} from '../core/types';

interface RovoMcpConsoleViewProps {
  changes: ChangeRequest[];
  sops: SopDocument[];
  reviewers: ReviewerProfile[];
  actionLogs: ForgeActionLog[];
  onExecuteAction: (
    channel: 'Rovo Agent' | 'Atlassian MCP',
    action: ForgeActionName,
    params: Record<string, unknown>
  ) => void;
}

const ACTION_CATALOG: Array<{
  name: ForgeActionName;
  label: string;
  verb: 'GET' | 'UPDATE' | 'CREATE';
  description: string;
}> = [
  {
    name: 'evaluate_change_compliance',
    label: 'Evaluate Change Compliance',
    verb: 'GET',
    description: 'Runs deterministic regulatory gate checks for a Jira issue.',
  },
  {
    name: 'detect_sop_drift',
    label: 'Detect Confluence SOP Drift',
    verb: 'GET',
    description: 'Checks linked Confluence SOPs for >180d expiration or drift.',
  },
  {
    name: 'record_independent_approval',
    label: 'Record Independent Approval',
    verb: 'UPDATE',
    description: 'Enforces separation of duties and signs off in Forge Storage.',
  },
  {
    name: 'refresh_sop_attestation',
    label: 'Refresh SOP Attestation',
    verb: 'UPDATE',
    description: 'Bumps SOP version, clears protocol drift, and updates review date.',
  },
  {
    name: 'generate_audit_dossier',
    label: 'Generate Audit Dossier',
    verb: 'CREATE',
    description: 'Computes SHA-256 evidence digest and publishes to Confluence.',
  },
  {
    name: 'query_teamwork_graph',
    label: 'Query Teamwork Graph',
    verb: 'GET',
    description: 'Retrieves synced regulatory control objects and linked Jira issues.',
  },
];

export function RovoMcpConsoleView({
  changes,
  sops,
  reviewers,
  actionLogs,
  onExecuteAction,
}: RovoMcpConsoleViewProps) {
  const [channel, setChannel] = useState<'Rovo Agent' | 'Atlassian MCP'>('Atlassian MCP');
  const [selectedAction, setSelectedAction] = useState<ForgeActionName>(
    'evaluate_change_compliance'
  );
  const [issueKey, setIssueKey] = useState(changes[0]?.issueKey ?? 'MED-418');
  const [approverId, setApproverId] = useState(reviewers[0]?.id ?? 'rev-priya');
  const [sopId, setSopId] = useState(sops[0]?.id ?? 'sop-14-2');
  const [rationale, setRationale] = useState(
    'Verified regulatory traceability and independent test suite results.'
  );

  const buildParams = (): Record<string, unknown> => {
    switch (selectedAction) {
      case 'evaluate_change_compliance':
      case 'detect_sop_drift':
      case 'generate_audit_dossier':
        return { issueKey };
      case 'record_independent_approval':
        return { issueKey, approverId, rationale };
      case 'refresh_sop_attestation':
        return { sopId };
      case 'query_teamwork_graph':
        return { framework: 'ISO 13485' };
    }
  };

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    onExecuteAction(channel, selectedAction, buildParams());
  };

  const currentParams = buildParams();
  const mcpRequestPreview = JSON.stringify(
    channel === 'Atlassian MCP'
      ? {
          jsonrpc: '2.0',
          method: 'tools/call',
          params: {
            name: `veriship:${selectedAction.replace(/_/g, '-')}`,
            arguments: currentParams,
          },
        }
      : {
          agent: 'veriship-compliance-auditor',
          action: selectedAction.replace(/_/g, '-'),
          inputs: currentParams,
        },
    null,
    2
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Rovo Compliance Agent & Atlassian MCP Console
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Execute the exact shared Forge <span className="font-mono text-xs">action</span>{' '}
            handlers bound to <span className="font-mono text-xs">rovo:agent</span> and{' '}
            <span className="font-mono text-xs">rovo:mcp</span>. Mutations update live workspace
            compliance state immediately.
          </p>
        </div>

        <div
          role="group"
          aria-label="Invocation channel"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0"
        >
          {(['Rovo Agent', 'Atlassian MCP'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setChannel(mode)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                channel === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 5 columns: Interactive Tool Runner */}
        <form
          onSubmit={handleRun}
          className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 xl:col-span-5"
        >
          <div>
            <label htmlFor="forge-action-select" className="block text-xs font-medium text-slate-600">
              Forge Action Tool
            </label>
            <select
              id="forge-action-select"
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value as ForgeActionName)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
            >
              {ACTION_CATALOG.map((item) => (
                <option key={item.name} value={item.name}>
                  [{item.verb}] {item.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              {ACTION_CATALOG.find((a) => a.name === selectedAction)?.description}
            </p>
          </div>

          {selectedAction !== 'refresh_sop_attestation' &&
            selectedAction !== 'query_teamwork_graph' && (
              <div>
                <label htmlFor="tool-issue-select" className="block text-xs font-medium text-slate-600">
                  Target Jira Issue
                </label>
                <select
                  id="tool-issue-select"
                  value={issueKey}
                  onChange={(e) => setIssueKey(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                >
                  {changes.map((c) => (
                    <option key={c.id} value={c.issueKey}>
                      {c.issueKey} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

          {selectedAction === 'record_independent_approval' && (
            <>
              <div>
                <label htmlFor="tool-approver-select" className="block text-xs font-medium text-slate-600">
                  Approver Profile
                </label>
                <select
                  id="tool-approver-select"
                  value={approverId}
                  onChange={(e) => setApproverId(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                >
                  {reviewers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tool-rationale-input" className="block text-xs font-medium text-slate-600">
                  Approval Rationale
                </label>
                <input
                  id="tool-rationale-input"
                  type="text"
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                />
              </div>
            </>
          )}

          {selectedAction === 'refresh_sop_attestation' && (
            <div>
              <label htmlFor="tool-sop-select" className="block text-xs font-medium text-slate-600">
                Confluence SOP Document
              </label>
              <select
                id="tool-sop-select"
                value={sopId}
                onChange={(e) => setSopId(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                {sops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} ({s.version}) — {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-slate-500">
              {channel === 'Atlassian MCP' ? 'MCP JSON-RPC Request Payload' : 'Rovo Agent Action Payload'}
            </p>
            <pre className="mt-1.5 overflow-x-auto rounded-md bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
              {mcpRequestPreview}
            </pre>
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0747A6]"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Execute via {channel}
          </button>
        </form>

        {/* Right 7 columns: Structured Execution History */}
        <section className="rounded-lg border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                Invocation Log & Structured Responses
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {actionLogs.length} call{actionLogs.length === 1 ? '' : 's'}
            </span>
          </div>

          {actionLogs.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Execute an action on the left to inspect live Rovo Agent or Atlassian MCP JSON
              responses.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {actionLogs.map((log) => (
                <li key={log.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{log.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#0052CC]">{log.action}</span>
                      {log.mutatedState && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-emerald-700">State updated</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono tabular-nums">
                      {log.executedAtIso.slice(11, 19)} UTC
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-900">{log.summary}</p>
                  <pre className="mt-2.5 max-h-56 overflow-auto rounded-md bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800">
                    {JSON.stringify(log.responsePayload, null, 2)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
