import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { evaluateChangeCompliance } from '../core/complianceEngine';
import type {
  ChangeRequest,
  RegulatoryControl,
  RegulatoryFramework,
  ReviewerProfile,
  SopDocument,
} from '../core/types';
import { ReadinessLabel } from './StatusLabel';

interface TeamworkGraphViewProps {
  changes: ChangeRequest[];
  sops: SopDocument[];
  controls: RegulatoryControl[];
  reviewers: ReviewerProfile[];
  referenceNowIso: string;
  onAddControl: (control: Omit<RegulatoryControl, 'id' | 'syncedToTeamworkGraph' | 'lastSyncedIso'>) => void;
  onOpenIssue: (issueKey: string) => void;
}

type SelectedGraphEntity =
  | { kind: 'control'; id: string }
  | { kind: 'change'; id: string }
  | { kind: 'sop'; id: string };

export function TeamworkGraphView({
  changes,
  sops,
  controls,
  reviewers,
  referenceNowIso,
  onAddControl,
  onOpenIssue,
}: TeamworkGraphViewProps) {
  const [selected, setSelected] = useState<SelectedGraphEntity>(
    controls[0] ? { kind: 'control', id: controls[0].id } : { kind: 'change', id: changes[0]?.id ?? '' }
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [framework, setFramework] = useState<RegulatoryFramework>('ISO 13485');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [syncMessage, setSyncMessage] = useState('');

  // Compute deterministic coordinates evenly across the 960px SVG canvas
  const colX = { control: 16, change: 385, sop: 754 };
  const nodeW = 190;
  const nodeH = 54;

  const rowHeight = Math.max(controls.length, changes.length, sops.length, 1);
  const svgHeight = Math.max(380, rowHeight * 84 + 60);

  const getY = (index: number, total: number) => {
    const span = svgHeight - 70;
    const step = span / Math.max(total, 1);
    return Math.round(45 + index * step + step / 2 - nodeH / 2);
  };

  const controlPositions = new Map(
    controls.map((c, idx) => [c.id, { x: colX.control, y: getY(idx, controls.length) }])
  );
  const changePositions = new Map(
    changes.map((c, idx) => [c.id, { x: colX.change, y: getY(idx, changes.length) }])
  );
  const sopPositions = new Map(
    sops.map((s, idx) => [s.id, { x: colX.sop, y: getY(idx, sops.length) }])
  );

  const handleSubmitControl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      setFormError('Control code and title are required to ingest into Teamwork Graph.');
      return;
    }
    setFormError('');
    onAddControl({
      code: code.trim(),
      title: title.trim(),
      framework,
      description:
        description.trim() ||
        `Regulatory control ingested via VeriShip graph:connector for ${framework}.`,
      owner: 'Dr. Priya Nair',
    });
    setSyncMessage(`Ingested ${code.trim()} into Teamwork Graph connector.`);
    setCode('');
    setTitle('');
    setDescription('');
    setShowAddForm(false);
  };

  const selectedControl =
    selected.kind === 'control' ? controls.find((c) => c.id === selected.id) : undefined;
  const selectedChange =
    selected.kind === 'change' ? changes.find((c) => c.id === selected.id) : undefined;
  const selectedSop =
    selected.kind === 'sop' ? sops.find((s) => s.id === selected.id) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Teamwork Graph Compliance Topology
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Maps ingested external regulatory controls (<span className="font-mono text-xs">graph:connector</span>)
            to live Jira change requests and Confluence SOP documents.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {showAddForm ? 'Cancel Ingest' : 'Ingest Regulatory Control'}
        </button>
      </div>

      {syncMessage && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{syncMessage}</span>
          <button
            type="button"
            onClick={() => setSyncMessage('')}
            className="text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleSubmitControl}
          className="rounded-lg border border-slate-200 bg-white p-5"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Ingest External Control Object into Teamwork Graph
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ctrl-code" className="block text-xs font-medium text-slate-600">
                Control Code
              </label>
              <input
                id="ctrl-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. ISO-27001 A.8.32"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ctrl-framework" className="block text-xs font-medium text-slate-600">
                Framework
              </label>
              <select
                id="ctrl-framework"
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
            <div>
              <label htmlFor="ctrl-title" className="block text-xs font-medium text-slate-600">
                Control Title
              </label>
              <input
                id="ctrl-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Change Management Verification"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-4">
            <label htmlFor="ctrl-desc" className="block text-xs font-medium text-slate-600">
              Audit Requirement Description
            </label>
            <input
              id="ctrl-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional control narrative exposed to Rovo Search…"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0052CC] focus:outline-none"
            />
          </div>
          {formError && <p className="mt-2 text-xs font-medium text-red-700">{formError}</p>}
          <div className="mt-4 flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0052CC] px-4 py-2 text-xs font-medium text-white hover:bg-[#0747A6]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Sync to Teamwork Graph
            </button>
          </div>
        </form>
      )}

      {/* Interactive SVG Graph + Inspector split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-5 xl:col-span-8">
          <div className="mb-3 grid min-w-[680px] grid-cols-3 text-xs font-medium text-slate-500">
            <span className="pl-2">Regulatory Controls (graph:connector)</span>
            <span className="text-center">Jira Change Requests</span>
            <span className="pr-2 text-right">Confluence SOPs</span>
          </div>

          <svg
            viewBox={`0 0 960 ${svgHeight}`}
            className="h-auto w-full min-w-[680px]"
            role="img"
            aria-label="Teamwork Graph connecting regulatory controls, Jira changes, and Confluence SOPs"
          >
            {/* Edges: Control -> Change */}
            {changes.map((chg) => {
              const target = changePositions.get(chg.id);
              if (!target) return null;
              return chg.linkedControlIds.map((ctrlId) => {
                const src = controlPositions.get(ctrlId);
                if (!src) return null;
                const active =
                  (selected.kind === 'control' && selected.id === ctrlId) ||
                  (selected.kind === 'change' && selected.id === chg.id);
                const x1 = src.x + nodeW;
                const y1 = src.y + nodeH / 2;
                const x2 = target.x;
                const y2 = target.y + nodeH / 2;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={`${ctrlId}-${chg.id}`}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? '#0052CC' : '#CBD5E1'}
                    strokeWidth={active ? 2.2 : 1.25}
                  />
                );
              });
            })}

            {/* Edges: Change -> SOP */}
            {changes.map((chg) => {
              const src = changePositions.get(chg.id);
              if (!src) return null;
              return chg.linkedSopIds.map((sopId) => {
                const target = sopPositions.get(sopId);
                if (!target) return null;
                const active =
                  (selected.kind === 'change' && selected.id === chg.id) ||
                  (selected.kind === 'sop' && selected.id === sopId);
                const x1 = src.x + nodeW;
                const y1 = src.y + nodeH / 2;
                const x2 = target.x;
                const y2 = target.y + nodeH / 2;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={`${chg.id}-${sopId}`}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? '#0052CC' : '#CBD5E1'}
                    strokeWidth={active ? 2.2 : 1.25}
                  />
                );
              });
            })}

            {/* Control Nodes */}
            {controls.map((ctrl) => {
              const pos = controlPositions.get(ctrl.id)!;
              const isSelected = selected.kind === 'control' && selected.id === ctrl.id;
              return (
                <g
                  key={ctrl.id}
                  onClick={() => setSelected({ kind: 'control', id: ctrl.id })}
                  className="cursor-pointer"
                >
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={nodeW}
                    height={nodeH}
                    rx={8}
                    fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                    stroke={isSelected ? '#0052CC' : '#CBD5E1'}
                    strokeWidth={isSelected ? 1.8 : 1}
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 22}
                    className="fill-slate-900 text-[11px] font-semibold"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {ctrl.code}
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 39}
                    className="fill-slate-500 text-[10px]"
                    style={{ fontFamily: 'DM Sans, sans-serif' }}
                  >
                    {ctrl.framework}
                  </text>
                </g>
              );
            })}

            {/* Jira Change Nodes */}
            {changes.map((chg) => {
              const pos = changePositions.get(chg.id)!;
              const isSelected = selected.kind === 'change' && selected.id === chg.id;
              const ev = evaluateChangeCompliance(chg, sops, reviewers, referenceNowIso);
              const strokeColor = isSelected
                ? '#0052CC'
                : ev.status === 'Ready to Ship'
                  ? '#16A34A'
                  : ev.status === 'Blocked'
                    ? '#DC2626'
                    : '#D97706';
              return (
                <g
                  key={chg.id}
                  onClick={() => setSelected({ kind: 'change', id: chg.id })}
                  className="cursor-pointer"
                >
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={nodeW}
                    height={nodeH}
                    rx={8}
                    fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 22}
                    className="fill-slate-900 text-[11px] font-semibold"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {chg.issueKey} · {ev.passedCount}/{ev.totalCount}
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 39}
                    className="fill-slate-600 text-[10px]"
                    style={{ fontFamily: 'DM Sans, sans-serif' }}
                  >
                    {ev.status}
                  </text>
                </g>
              );
            })}

            {/* Confluence SOP Nodes */}
            {sops.map((sop) => {
              const pos = sopPositions.get(sop.id)!;
              const isSelected = selected.kind === 'sop' && selected.id === sop.id;
              return (
                <g
                  key={sop.id}
                  onClick={() => setSelected({ kind: 'sop', id: sop.id })}
                  className="cursor-pointer"
                >
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={nodeW}
                    height={nodeH}
                    rx={8}
                    fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                    stroke={isSelected ? '#0052CC' : sop.hasDrift ? '#DC2626' : '#CBD5E1'}
                    strokeWidth={isSelected ? 1.8 : 1}
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 22}
                    className="fill-slate-900 text-[11px] font-semibold"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {sop.code} ({sop.version})
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 39}
                    className="fill-slate-500 text-[10px]"
                    style={{ fontFamily: 'DM Sans, sans-serif' }}
                  >
                    {sop.hasDrift ? 'Drift flagged' : sop.confluenceSpace}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Accessible quick node selector buttons below the SVG so keyboard/screen readers can inspect every node */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <span className="text-xs font-medium text-slate-500">Quick inspect:</span>
            {controls.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected({ kind: 'control', id: c.id })}
                className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                  selected.kind === 'control' && selected.id === c.id
                    ? 'bg-[#0052CC] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>
        </section>

        {/* Right Node Inspector */}
        <aside className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-4">
          <p className="text-xs font-medium text-slate-500">Selected Graph Node</p>

          {selectedControl && (
            <div className="mt-3 space-y-4">
              <div>
                <p className="font-mono text-sm font-semibold text-[#0052CC]">
                  {selectedControl.code}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedControl.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {selectedControl.description}
                </p>
              </div>
              <div className="space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600">
                <p>
                  <strong className="font-medium text-slate-900">Framework:</strong>{' '}
                  {selectedControl.framework}
                </p>
                <p>
                  <strong className="font-medium text-slate-900">Control Owner:</strong>{' '}
                  {selectedControl.owner}
                </p>
                <p className="font-mono tabular-nums">
                  <strong className="font-sans font-medium text-slate-900">Synced:</strong>{' '}
                  {selectedControl.lastSyncedIso.slice(0, 16).replace('T', ' ')} UTC
                </p>
              </div>
              <div className="border-t border-slate-200 pt-4">
                <p className="text-xs font-medium text-slate-500">Linked Jira Changes</p>
                <ul className="mt-2 space-y-2">
                  {changes
                    .filter((ch) => ch.linkedControlIds.includes(selectedControl.id))
                    .map((ch) => (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => onOpenIssue(ch.issueKey)}
                          className="text-left text-sm font-medium text-[#0052CC] hover:underline"
                        >
                          <span className="font-mono">{ch.issueKey}</span> — {ch.title}
                        </button>
                      </li>
                    ))}
                  {changes.filter((ch) => ch.linkedControlIds.includes(selectedControl.id))
                    .length === 0 && (
                    <li className="text-xs text-slate-500">
                      No Jira changes mapped to this control yet.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {selectedChange && (() => {
            const ev = evaluateChangeCompliance(
              selectedChange,
              sops,
              reviewers,
              referenceNowIso
            );
            return (
              <div className="mt-3 space-y-4">
                <div>
                  <p className="font-mono text-sm font-semibold text-[#0052CC]">
                    {selectedChange.issueKey}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {selectedChange.title}
                  </h3>
                  <div className="mt-2">
                    <ReadinessLabel status={ev.status} />
                  </div>
                </div>
                <p className="text-sm text-slate-600">{selectedChange.description}</p>
                <button
                  type="button"
                  onClick={() => onOpenIssue(selectedChange.issueKey)}
                  className="inline-flex items-center rounded-md bg-[#0052CC] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0747A6]"
                >
                  Open Issue Compliance Panel
                </button>
              </div>
            );
          })()}

          {selectedSop && (
            <div className="mt-3 space-y-4">
              <div>
                <p className="font-mono text-sm font-semibold text-[#0052CC]">
                  {selectedSop.code} · {selectedSop.version}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedSop.title}
                </h3>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600">
                <p>
                  <strong className="font-medium text-slate-900">Confluence Space:</strong>{' '}
                  {selectedSop.confluenceSpace}
                </p>
                <p>
                  <strong className="font-medium text-slate-900">Owner:</strong>{' '}
                  {selectedSop.ownerName}
                </p>
                <p className="font-mono tabular-nums">
                  <strong className="font-sans font-medium text-slate-900">Last Reviewed:</strong>{' '}
                  {selectedSop.lastReviewedIso.slice(0, 10)}
                </p>
              </div>
              {selectedSop.hasDrift && (
                <p className="rounded-md bg-red-50 p-3 text-xs text-red-800">
                  {selectedSop.driftSummary}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
