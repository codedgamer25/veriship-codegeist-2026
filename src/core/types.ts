export type RegulatoryFramework =
  | 'ISO 13485'
  | 'FDA 21 CFR Part 11'
  | 'HIPAA'
  | 'SOC 2'
  | 'DORA';

export type IndustryTrack = 'MedTech' | 'Healthcare' | 'FinTech';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ReadinessStatus = 'Blocked' | 'Needs Review' | 'Ready to Ship';

export type GateStatus = 'passed' | 'failed' | 'warning';

export interface ReviewerProfile {
  id: string;
  name: string;
  role: string;
  department: string;
  avatarUrl: string;
  initials: string;
}

export interface SopDocument {
  id: string;
  code: string;
  title: string;
  confluenceSpace: string;
  version: string;
  lastReviewedIso: string;
  ownerName: string;
  hasDrift: boolean;
  driftSummary?: string;
}

export interface ValidationCheck {
  id: string;
  source: 'Bitbucket Pipelines' | 'Clinical Verification Suite' | 'Penetration Test' | 'QA Protocol';
  name: string;
  status: 'passed' | 'failed' | 'pending';
  runAtIso: string;
  commitHash: string;
}

export interface AuditDossier {
  id: string;
  confluencePageTitle: string;
  confluenceUrlPath: string;
  generatedAtIso: string;
  generatedBy: string;
  sha256: string;
  revisionSnapshot: number;
  summary: string;
  controlIds: string[];
}

export interface RegulatoryControl {
  id: string;
  code: string;
  framework: RegulatoryFramework;
  title: string;
  description: string;
  owner: string;
  syncedToTeamworkGraph: boolean;
  lastSyncedIso: string;
}

export interface ChangeRequest {
  id: string;
  issueKey: string;
  title: string;
  description: string;
  industry: IndustryTrack;
  framework: RegulatoryFramework;
  riskLevel: RiskLevel;
  authorId: string;
  approverId: string | null;
  approvalRationale?: string;
  approvedAtIso?: string;
  linkedSopIds: string[];
  linkedControlIds: string[];
  validationChecks: ValidationCheck[];
  rollbackPlan: string;
  revision: number;
  targetRelease: string;
  updatedAtIso: string;
  dossier: AuditDossier | null;
}

export interface GateCheckResult {
  id:
    | 'separation_of_duties'
    | 'sop_freshness'
    | 'verification_evidence'
    | 'risk_mitigation'
    | 'audit_dossier';
  label: string;
  status: GateStatus;
  detail: string;
  remediationHint?: string;
}

export interface ComplianceEvaluation {
  issueKey: string;
  status: ReadinessStatus;
  passedCount: number;
  totalCount: number;
  readinessPercent: number;
  gates: GateCheckResult[];
  blockers: string[];
  evaluatedAtIso: string;
}

export type ForgeActionName =
  | 'evaluate_change_compliance'
  | 'detect_sop_drift'
  | 'record_independent_approval'
  | 'refresh_sop_attestation'
  | 'generate_audit_dossier'
  | 'query_teamwork_graph';

export interface ForgeActionLog {
  id: string;
  channel: 'Rovo Agent' | 'Atlassian MCP';
  action: ForgeActionName;
  issueKey?: string;
  executedAtIso: string;
  summary: string;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
  mutatedState: boolean;
}

export interface WorkspaceState {
  changes: ChangeRequest[];
  sops: SopDocument[];
  controls: RegulatoryControl[];
  reviewers: ReviewerProfile[];
  actionLogs: ForgeActionLog[];
}
