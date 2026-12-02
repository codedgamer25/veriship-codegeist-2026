import { useMemo, useState } from 'react';
import { ArrowRight, Database, Plus, Search } from 'lucide-react';
import { evaluateChangeCompliance } from '../core/complianceEngine';
import type {
  ChangeRequest,
  IndustryTrack,
  ReadinessStatus,
  ReviewerProfile,
  SopDocument,
} from '../core/types';
import { ReadinessLabel } from './StatusLabel';
import { ReviewerAvatar } from './ReviewerAvatar';

interface ChangeQueueViewProps {
  changes: ChangeRequest[];
  sops: SopDocument[];
  reviewers: ReviewerProfile[];
  referenceNowIso: string;
  onSelectIssue: (issueKey: string) => void;
  onOpenNewModal: () => void;
  onLoadDemoData: () => void;
}

export function ChangeQueueView({
  changes,
  sops,
  reviewers,
  referenceNowIso,
  onSelectIssue,
  onOpenNewModal,
  onLoadDemoData,
}: ChangeQueueViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReadinessStatus>('All');
  const [industryFilter, setIndustryFilter] = useState<'All' | IndustryTrack>('All');

  const evaluatedRows = useMemo(() => {
    return changes.map((change) => ({
      change,
      evaluation: evaluateChangeCompliance(change, sops, reviewers, referenceNowIso),
    }));
  }, [changes, sops, reviewers, referenceNowIso]);

  const counts = useMemo(() => {
    let ready = 0;
    let needsReview = 0;
    let blocked = 0;
    let sealedDossiers = 0;
    for (const row of evaluatedRows) {
      if (row.evaluation.status === 'Ready to Ship') ready++;
      else if (row.evaluation.status === 'Needs Review') needsReview++;
      else blocked++;
      if (row.change.dossier) sealedDossiers++;
    }
    return { total: evaluatedRows.length, ready, needsReview, blocked, sealedDossiers };
  }, [evaluatedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedRows.filter(({ change, evaluation }) => {
      if (statusFilter !== 'All' && evaluation.status !== statusFilter) return false;
      if (industryFilter !== 'All' && change.industry !== industryFilter) return false;
      if (!q) return true;
      return (
        change.issueKey.toLowerCase().includes(q) ||
        change.title.toLowerCase().includes(q) ||
        change.framework.toLowerCase().includes(q) ||
        change.targetRelease.toLowerCase().includes(q)
      );
    });
  }, [evaluatedRows, searchQuery, statusFilter, industryFilter]);

  if (changes.length === 0) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white px-8 py-16 text-center">
        <h2 className="text-xl font-semibold text-slate-900">
          No regulated change requests in this Jira site
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
          Create a regulated Jira change request or load the MedTech, Healthcare, and FinTech
          judge demo scenario to evaluate live separation-of-duties, SOP freshness, and SHA-256
          audit dossiers.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadDemoData}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0747A6] whitespace-nowrap"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            Load Judge Demo Data
          </button>
          <button
            type="button"
            onClick={onOpenNewModal}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create First Change Request
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      {/* Summary metrics strip — clean hairline dividers, single surface, tabular numerals */}
      <section
        aria-label="Compliance summary"
        className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Tracked Changes</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {counts.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active release queue</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Blocked Releases</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-red-700 tabular-nums">
            {counts.blocked}
          </p>
          <p className="mt-1 text-xs text-slate-500">Hard regulatory gate failed</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Ready to Ship</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {counts.ready}
          </p>
          <p className="mt-1 text-xs text-slate-500">All 5 gates verified</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sealed Dossiers</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {counts.sealedDossiers}
          </p>
          <p className="mt-1 text-xs text-slate-500">SHA-256 Confluence packs</p>
        </div>
      </section>

      {/* Main data grid container */}
      <section className="rounded-lg border border-slate-200 bg-white">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="change-search" className="sr-only">
              Filter change requests
            </label>
            <input
              id="change-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search key, title, framework, or release…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0052CC] focus:outline-none focus:ring-2 focus:ring-[#0052CC]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter by readiness status"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              {(['All', 'Blocked', 'Needs Review', 'Ready to Ship'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <label htmlFor="industry-select" className="sr-only">
              Filter by industry
            </label>
            <select
              id="industry-select"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value as 'All' | IndustryTrack)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0052CC] focus:outline-none focus:ring-2 focus:ring-[#0052CC]/20"
            >
              <option value="All">All Industries</option>
              <option value="MedTech">MedTech</option>
              <option value="Healthcare">Healthcare</option>
              <option value="FinTech">FinTech</option>
            </select>
          </div>
        </div>

        {/* High-density enterprise table */}
        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No change requests match the active filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setIndustryFilter('All');
              }}
              className="mt-3 text-sm font-medium text-[#0052CC] hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-4 pl-5">Jira Issue</th>
                  <th className="px-4 py-3">Framework & Risk</th>
                  <th className="px-4 py-3">Approver</th>
                  <th className="px-4 py-3 text-right">Gates</th>
                  <th className="px-4 py-3">Ship Readiness</th>
                  <th className="py-3 pr-5 pl-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRows.map(({ change, evaluation }) => {
                  const approver = change.approverId
                    ? reviewers.find((r) => r.id === change.approverId)
                    : undefined;
                  const isSelfApproved = change.approverId === change.authorId;

                  return (
                    <tr
                      key={change.id}
                      className="transition-colors hover:bg-slate-50"
                    >
                      <td className="py-3.5 pr-4 pl-5 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectIssue(change.issueKey)}
                          className="group text-left focus:outline-none"
                        >
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-[#0052CC] group-hover:underline">
                              {change.issueKey}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{change.targetRelease}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Rev {change.revision}</span>
                          </div>
                          <p className="mt-1 font-medium text-slate-900 group-hover:text-[#0052CC]">
                            {change.title}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="font-medium text-slate-900">{change.framework}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {change.industry} · {change.riskLevel} risk
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <ReviewerAvatar reviewer={approver} size="sm" />
                          <div>
                            <div className="text-sm text-slate-900">
                              {approver ? approver.name : 'Unassigned'}
                            </div>
                            <div
                              className={`text-xs ${
                                isSelfApproved ? 'font-medium text-red-700' : 'text-slate-500'
                              }`}
                            >
                              {isSelfApproved
                                ? 'Self-approval conflict'
                                : approver
                                  ? approver.role
                                  : 'Needs independent QA'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right align-top font-mono text-sm text-slate-700 tabular-nums whitespace-nowrap">
                        {evaluation.passedCount}/{evaluation.totalCount}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <ReadinessLabel status={evaluation.status} />
                        {evaluation.blockers.length > 0 ? (
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-slate-500">
                            {evaluation.blockers[0]}
                          </p>
                        ) : (
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            {change.dossier
                              ? `SHA ${change.dossier.sha256.slice(0, 10)}…`
                              : 'Verified'}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-5 pl-4 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectIssue(change.issueKey)}
                          aria-label={`Open compliance panel for ${change.issueKey}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Inspect
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
