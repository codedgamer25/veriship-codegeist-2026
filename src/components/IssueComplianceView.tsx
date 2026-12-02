import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { daysBetweenIso, evaluateChangeCompliance } from '../core/complianceEngine';
import type {
  ChangeRequest,
  RegulatoryControl,
  ReviewerProfile,
  SopDocument,
} from '../core/types';
import { GateStatusLabel, ReadinessLabel } from './StatusLabel';
import { ReviewerAvatar } from './ReviewerAvatar';

interface IssueComplianceViewProps {
  change: ChangeRequest;
  sops: SopDocument[];
  controls: RegulatoryControl[];
  reviewers: ReviewerProfile[];
  referenceNowIso: string;
  onBackToQueue: () => void;
  onAssignApprover: (issueKey: string, approverId: string, rationale: string) => void;
  onRefreshSop: (sopId: string) => void;
  onSaveRollbackPlan: (issueKey: string, rollbackPlan: string) => void;
  onPassValidationCheck: (issueKey: string, checkId: string) => void;
  onGenerateDossier: (issueKey: string) => void;
}

export function IssueComplianceView({
  change,
  sops,
  controls,
  reviewers,
  referenceNowIso,
  onBackToQueue,
  onAssignApprover,
  onRefreshSop,
  onSaveRollbackPlan,
  onPassValidationCheck,
  onGenerateDossier,
}: IssueComplianceViewProps) {
  const evaluation = evaluateChangeCompliance(change, sops, reviewers, referenceNowIso);
  const author = reviewers.find((r) => r.id === change.authorId);
  const approver = change.approverId
    ? reviewers.find((r) => r.id === change.approverId)
    : undefined;
  const independentReviewers = reviewers.filter((r) => r.id !== change.authorId);

  const [selectedApproverId, setSelectedApproverId] = useState(
    independentReviewers[0]?.id ?? ''
  );
  const [rationale, setRationale] = useState(
    change.approvalRationale ??
      'Independent QA verification complete: design controls and test evidence satisfy release criteria.'
  );
  const [rollbackDraft, setRollbackDraft] = useState(change.rollbackPlan);
  const [rollbackError, setRollbackError] = useState('');
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    setRollbackDraft(change.rollbackPlan);
    setRollbackError('');
    setSelectedApproverId(
      change.approverId && change.approverId !== change.authorId
        ? change.approverId
        : (independentReviewers[0]?.id ?? '')
    );
  }, [change.id, change.approverId, change.authorId, change.rollbackPlan]);

  const linkedSops = sops.filter((s) => change.linkedSopIds.includes(s.id));
  const linkedControls = controls.filter((c) => change.linkedControlIds.includes(c.id));

  const handleSaveRollback = (e: React.FormEvent) => {
    e.preventDefault();
    if (rollbackDraft.trim().length < 20) {
      setRollbackError('Enter a concrete rollback procedure of at least 20 characters.');
      return;
    }
    setRollbackError('');
    onSaveRollbackPlan(change.issueKey, rollbackDraft.trim());
  };

  const handleCopyHash = async () => {
    if (!change.dossier) return;
    try {
      await navigator.clipboard.writeText(change.dossier.sha256);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      setCopiedHash(false);
    }
  };

  const hardGatesPassed = evaluation.gates
    .filter((g) => g.id !== 'audit_dossier')
    .every((g) => g.status === 'passed');

  return (
    <div className="space-y-8">
      {/* Top context bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToQueue}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Change Control Queue
          </button>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-[#0052CC]">{change.issueKey}</span>
            <span aria-hidden="true">·</span>
            <span>{change.industry}</span>
            <span aria-hidden="true">·</span>
            <span>{change.framework}</span>
            <span aria-hidden="true">·</span>
            <span>{change.riskLevel} risk</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Rev {change.revision}</span>
            <span aria-hidden="true">·</span>
            <span>{change.targetRelease}</span>
          </div>

          <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            {change.title}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
            {change.description}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
          <div className="flex items-center gap-3">
            <ReadinessLabel status={evaluation.status} />
            <span className="font-mono text-sm font-medium text-slate-700 tabular-nums">
              {evaluation.passedCount}/{evaluation.totalCount} gates
            </span>
          </div>
          <button
            type="button"
            onClick={() => onGenerateDossier(change.issueKey)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0052CC] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0747A6] whitespace-nowrap"
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            {change.dossier ? 'Regenerate Audit Dossier' : 'Generate Audit Dossier'}
          </button>
          {!hardGatesPassed && (
            <p className="text-xs text-slate-500">
              Resolve failed gates below to achieve full release clearance.
            </p>
          )}
        </div>
      </div>

      {/* Main 2-column Jira Issue Panel layout */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Left 7 columns: Deterministic Compliance Gates + Inline Remediation */}
        <div className="space-y-6 xl:col-span-7">
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Deterministic Compliance Gates
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Evaluated live by VeriShip Forge resolver against {change.framework} rules.
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {evaluation.readinessPercent}%
              </span>
            </div>

            <ul className="divide-y divide-slate-200">
              {evaluation.gates.map((gate) => (
                <li key={gate.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{gate.label}</p>
                      <p className="mt-1 text-sm text-slate-600">{gate.detail}</p>
                    </div>
                    <GateStatusLabel status={gate.status} />
                  </div>

                  {/* Actionable inline remediation controls directly inside each failing gate */}
                  {gate.id === 'separation_of_duties' && gate.status !== 'passed' && (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="text-xs font-medium text-slate-700">
                        Assign Independent QA / Compliance Approver
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="independent-approver-select"
                            className="block text-xs text-slate-500"
                          >
                            Independent Reviewer (cannot be {author?.name})
                          </label>
                          <select
                            id="independent-approver-select"
                            value={selectedApproverId}
                            onChange={(e) => setSelectedApproverId(e.target.value)}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                          >
                            {independentReviewers.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} — {r.role}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="approval-rationale-input"
                            className="block text-xs text-slate-500"
                          >
                            Sign-Off Rationale
                          </label>
                          <input
                            id="approval-rationale-input"
                            type="text"
                            value={rationale}
                            onChange={(e) => setRationale(e.target.value)}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onAssignApprover(change.issueKey, selectedApproverId, rationale)
                        }
                        className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                      >
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Record Independent Approval
                      </button>
                    </div>
                  )}

                  {gate.id === 'sop_freshness' && gate.status !== 'passed' && (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      {linkedSops.map((sop) => {
                        const age = daysBetweenIso(sop.lastReviewedIso, referenceNowIso);
                        const needsAction = sop.hasDrift || age > 180;
                        if (!needsAction) return null;
                        return (
                          <div
                            key={sop.id}
                            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                {sop.code} ({sop.version}) · {sop.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600">
                                {sop.driftSummary ??
                                  `Last reviewed ${age} days ago (exceeds 180-day limit).`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRefreshSop(sop.id)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              Confirm SOP Review ({sop.code})
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {gate.id === 'verification_evidence' && gate.status !== 'passed' && (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      {change.validationChecks
                        .filter((chk) => chk.status !== 'passed')
                        .map((chk) => (
                          <div
                            key={chk.id}
                            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-900">{chk.name}</p>
                              <p className="text-xs text-slate-500">
                                {chk.source} · Commit <span className="font-mono">{chk.commitHash}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onPassValidationCheck(change.issueKey, chk.id)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Record Verified Re-Run
                            </button>
                          </div>
                        ))}
                    </div>
                  )}

                  {gate.id === 'risk_mitigation' && gate.status !== 'passed' && (
                    <form
                      onSubmit={handleSaveRollback}
                      className="mt-4 border-t border-slate-100 pt-4"
                    >
                      <label
                        htmlFor="rollback-plan-textarea"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Verified Rollback Procedure (required for {change.riskLevel} risk)
                      </label>
                      <textarea
                        id="rollback-plan-textarea"
                        rows={2}
                        value={rollbackDraft}
                        onChange={(e) => setRollbackDraft(e.target.value)}
                        placeholder="Describe exact rollback artifact, traffic switch, and post-revert verification steps…"
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
                      />
                      {rollbackError && (
                        <p className="mt-1 text-xs font-medium text-red-700">{rollbackError}</p>
                      )}
                      <button
                        type="submit"
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                      >
                        Save Rollback Procedure
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Linked Bitbucket / Verification Runs */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Verification Evidence & Builds
              </h3>
            </div>
            <ul className="divide-y divide-slate-200">
              {change.validationChecks.map((check) => (
                <li
                  key={check.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{check.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {check.source} · Commit{' '}
                      <span className="font-mono text-slate-700">{check.commitHash}</span> ·{' '}
                      <span className="font-mono tabular-nums">
                        {check.runAtIso.slice(0, 10)}
                      </span>
                    </p>
                  </div>
                  <GateStatusLabel
                    status={check.status === 'passed' ? 'passed' : 'failed'}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right 5 columns: Confluence Audit Dossier + Ownership + Linked Context */}
        <div className="space-y-6 xl:col-span-5">
          {/* Tamper-evident Confluence Audit Dossier */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Confluence Audit Evidence Pack
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                SHA-256 cryptographic snapshot written directly to Confluence space COMP.
              </p>
            </div>

            {change.dossier ? (
              <div className="space-y-4 px-6 py-5 text-sm">
                <div>
                  <p className="text-xs font-medium text-slate-500">Confluence Page</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {change.dossier.confluencePageTitle}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {change.dossier.confluenceUrlPath}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      SHA-256 Integrity Digest (Rev {change.dossier.revisionSnapshot})
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyHash}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0052CC] hover:underline"
                    >
                      {copiedHash ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy digest
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800">
                    {change.dossier.sha256}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <p>{change.dossier.summary}</p>
                  <p className="mt-2 font-mono text-slate-500 tabular-nums">
                    Sealed by {change.dossier.generatedBy} · {change.dossier.generatedAtIso.slice(0, 16).replace('T', ' ')} UTC
                  </p>
                </div>
              </div>
            ) : (
              <div className="px-6 py-6 text-sm text-slate-600">
                <p>
                  No Confluence Audit Evidence Pack has been sealed for{' '}
                  <span className="font-mono font-medium text-slate-900">{change.issueKey}</span>{' '}
                  yet.
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Click <strong className="font-medium text-slate-700">Generate Audit Dossier</strong>{' '}
                  above or ask the Rovo Compliance Agent to seal this change.
                </p>
              </div>
            )}
          </section>

          {/* Governance Custody */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Chain of Custody & Connected Context
              </h3>
            </div>

            <div className="divide-y divide-slate-200 text-sm">
              <div className="flex items-center justify-between gap-3 px-6 py-3.5">
                <span className="text-xs font-medium text-slate-500">Change Author</span>
                <div className="flex items-center gap-2">
                  <ReviewerAvatar reviewer={author} size="sm" />
                  <span className="font-medium text-slate-900">{author?.name ?? change.authorId}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-6 py-3.5">
                <span className="text-xs font-medium text-slate-500">QA / Risk Approver</span>
                <div className="flex items-center gap-2">
                  <ReviewerAvatar reviewer={approver} size="sm" />
                  <span
                    className={`font-medium ${
                      change.approverId === change.authorId ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {approver ? approver.name : 'Unassigned'}
                  </span>
                </div>
              </div>

              <div className="px-6 py-4">
                <p className="text-xs font-medium text-slate-500">Linked Confluence SOPs</p>
                <ul className="mt-2 space-y-2">
                  {linkedSops.map((sop) => {
                    const ageDays = daysBetweenIso(sop.lastReviewedIso, referenceNowIso);
                    return (
                      <li key={sop.id} className="text-xs text-slate-700">
                        <span className="font-mono font-semibold text-slate-900">{sop.code}</span>{' '}
                        · {sop.title}{' '}
                        <span className="font-mono text-slate-500 tabular-nums">
                          ({sop.version}, {ageDays}d ago)
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="px-6 py-4">
                <p className="text-xs font-medium text-slate-500">
                  Teamwork Graph Regulatory Controls
                </p>
                <ul className="mt-2 space-y-2">
                  {linkedControls.map((ctrl) => (
                    <li key={ctrl.id} className="text-xs text-slate-700">
                      <span className="font-mono font-semibold text-slate-900">{ctrl.code}</span>{' '}
                      · {ctrl.title}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
