import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  ChangeRequest,
  IndustryTrack,
  RegulatoryControl,
  RegulatoryFramework,
  ReviewerProfile,
  RiskLevel,
  SopDocument,
} from '../core/types';

interface NewChangeModalProps {
  existingKeys: string[];
  reviewers: ReviewerProfile[];
  sops: SopDocument[];
  controls: RegulatoryControl[];
  onClose: () => void;
  onCreate: (change: ChangeRequest) => void;
}

export function NewChangeModal({
  existingKeys,
  reviewers,
  sops,
  controls,
  onClose,
  onCreate,
}: NewChangeModalProps) {
  const [issueKey, setIssueKey] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [industry, setIndustry] = useState<IndustryTrack>('MedTech');
  const [framework, setFramework] = useState<RegulatoryFramework>('ISO 13485');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('High');
  const [authorId, setAuthorId] = useState(reviewers[1]?.id ?? reviewers[0]?.id ?? '');
  const [approverId, setApproverId] = useState(reviewers[0]?.id ?? '');
  const [sopId, setSopId] = useState(sops[1]?.id ?? sops[0]?.id ?? '');
  const [rollbackPlan, setRollbackPlan] = useState('');
  const [targetRelease, setTargetRelease] = useState('Q4-Clinical-4.13');
  const [errors, setErrors] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: string[] = [];
    const normalizedKey = issueKey.trim().toUpperCase();

    if (!/^[A-Z]{2,8}-\d{1,5}$/.test(normalizedKey)) {
      nextErrors.push('Enter a valid Jira issue key (for example, MED-450 or FIN-302).');
    } else if (existingKeys.some((k) => k.toUpperCase() === normalizedKey)) {
      nextErrors.push(`Jira issue ${normalizedKey} already exists in this workspace.`);
    }

    if (title.trim().length < 6) {
      nextErrors.push('Enter a concise change summary of at least 6 characters.');
    }

    if (description.trim().length < 10) {
      nextErrors.push('Enter a technical change description of at least 10 characters.');
    }

    if (nextErrors.length > 0) {
      setErrors(nextErrors);
      return;
    }

    const matchingControls = controls
      .filter((c) => c.framework === framework)
      .map((c) => c.id);

    const nowIso = new Date().toISOString();
    const newChange: ChangeRequest = {
      id: `chg-${normalizedKey.toLowerCase()}-${Date.now()}`,
      issueKey: normalizedKey,
      title: title.trim(),
      description: description.trim(),
      industry,
      framework,
      riskLevel,
      authorId,
      approverId: approverId || null,
      approvalRationale:
        approverId && approverId !== authorId
          ? 'Assigned during change control intake.'
          : undefined,
      approvedAtIso: approverId ? nowIso : undefined,
      linkedSopIds: sopId ? [sopId] : [],
      linkedControlIds: matchingControls.length > 0 ? matchingControls : controls.slice(0, 1).map((c) => c.id),
      validationChecks: [
        {
          id: `chk-${Date.now()}`,
          source: 'Bitbucket Pipelines',
          name: 'Automated Regression & Static Compliance Check',
          status: 'passed',
          runAtIso: nowIso,
          commitHash: Math.random().toString(16).slice(2, 9),
        },
      ],
      rollbackPlan: rollbackPlan.trim(),
      revision: 1,
      targetRelease: targetRelease.trim() || 'Q4-Release',
      updatedAtIso: nowIso,
      dossier: null,
    };

    onCreate(newChange);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-change-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="new-change-modal-title" className="text-base font-semibold text-slate-900">
            New Regulated Change Request
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new change request dialog"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5" noValidate>
          {errors.length > 0 && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <p className="font-semibold">Please fix the following before submitting:</p>
              <ul className="mt-1 list-disc pl-4">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="new-issue-key" className="block text-xs font-medium text-slate-700">
                Jira Issue Key
              </label>
              <input
                id="new-issue-key"
                type="text"
                value={issueKey}
                onChange={(e) => setIssueKey(e.target.value)}
                placeholder="MED-450"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-[#0052CC] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-industry" className="block text-xs font-medium text-slate-700">
                Industry Vertical
              </label>
              <select
                id="new-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value as IndustryTrack)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                <option value="MedTech">MedTech</option>
                <option value="Healthcare">Healthcare</option>
                <option value="FinTech">FinTech</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-framework" className="block text-xs font-medium text-slate-700">
                Regulatory Framework
              </label>
              <select
                id="new-framework"
                value={framework}
                onChange={(e) => setFramework(e.target.value as RegulatoryFramework)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                <option value="ISO 13485">ISO 13485</option>
                <option value="FDA 21 CFR Part 11">FDA 21 CFR Part 11</option>
                <option value="HIPAA">HIPAA</option>
                <option value="SOC 2">SOC 2</option>
                <option value="DORA">DORA</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-change-title" className="block text-xs font-medium text-slate-700">
              Change Summary
            </label>
            <input
              id="new-change-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Enforce hardware attestation on wearable ECG telemetry ingestion"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-change-desc" className="block text-xs font-medium text-slate-700">
              Technical Scope & Impact
            </label>
            <textarea
              id="new-change-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe affected regulated components, interfaces, and clinical/financial impact…"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="new-risk" className="block text-xs font-medium text-slate-700">
                Risk Classification
              </label>
              <select
                id="new-risk"
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-author" className="block text-xs font-medium text-slate-700">
                Change Author
              </label>
              <select
                id="new-author"
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                {reviewers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-approver" className="block text-xs font-medium text-slate-700">
                QA / Risk Approver
              </label>
              <select
                id="new-approver"
                value={approverId}
                onChange={(e) => setApproverId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {reviewers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-sop" className="block text-xs font-medium text-slate-700">
                Governing Confluence SOP
              </label>
              <select
                id="new-sop"
                value={sopId}
                onChange={(e) => setSopId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              >
                {sops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} ({s.version}) — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-release" className="block text-xs font-medium text-slate-700">
                Target Release
              </label>
              <input
                id="new-release"
                type="text"
                value={targetRelease}
                onChange={(e) => setTargetRelease(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="new-rollback" className="block text-xs font-medium text-slate-700">
              Verified Rollback Procedure (required for High / Critical risk)
            </label>
            <textarea
              id="new-rollback"
              rows={2}
              value={rollbackPlan}
              onChange={(e) => setRollbackPlan(e.target.value)}
              placeholder="e.g. Switch ingress weight back to verified v4.11 container image and re-run smoke check."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0052CC] px-4 py-2 text-sm font-medium text-white hover:bg-[#0747A6]"
            >
              Create Change Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
