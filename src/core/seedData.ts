import type { WorkspaceState } from './types';
import { buildAuditDossier } from './complianceEngine';

export const SEED_REFERENCE_NOW_ISO = '2026-11-27T14:30:00.000Z';

export function createSeedWorkspaceState(): WorkspaceState {
  const reviewers = [
    {
      id: 'rev-priya',
      name: 'Dr. Priya Nair',
      role: 'Director of Quality Assurance',
      department: 'MedTech QA & Regulatory',
      avatarUrl: '/src/assets/images/avatar_priya_nair_1795790662421.jpg',
      initials: 'PN',
    },
    {
      id: 'rev-marcus',
      name: 'Marcus Vance',
      role: 'Principal Platform Engineer',
      department: 'Embedded & Cloud Engineering',
      avatarUrl: '/src/assets/images/avatar_marcus_vance_1795790662170.jpg',
      initials: 'MV',
    },
    {
      id: 'rev-elena',
      name: 'Elena Rostova',
      role: 'Lead Risk & Security Auditor',
      department: 'FinTech Governance & SOC 2',
      avatarUrl: '/src/assets/images/avatar_elena_rostova_1795790663860.jpg',
      initials: 'ER',
    },
  ];

  const sops = [
    {
      id: 'sop-14-2',
      code: 'SOP-14.2',
      title: 'Infusion Pump Firmware Calibration & Telemetry Validation',
      confluenceSpace: 'MED-QMS',
      version: 'v3.4',
      lastReviewedIso: '2026-03-10T09:00:00.000Z', // 262 days old -> triggers freshness gate
      ownerName: 'Dr. Priya Nair',
      hasDrift: true,
      driftSummary:
        'Section 4.3 references legacy TLS 1.2 device handshake; MED-418 introduces mutual TLS 1.3 telemetry.',
    },
    {
      id: 'sop-08-1',
      code: 'SOP-08.1',
      title: 'Electronic Signature Audit Trail & 21 CFR Part 11 Controls',
      confluenceSpace: 'MED-QMS',
      version: 'v5.1',
      lastReviewedIso: '2026-09-18T11:30:00.000Z',
      ownerName: 'Dr. Priya Nair',
      hasDrift: false,
    },
    {
      id: 'sop-fin-22',
      code: 'SOP-FIN-22',
      title: 'Automated Clearing House Settlement Cutover & Rollback',
      confluenceSpace: 'FIN-COMP',
      version: 'v2.8',
      lastReviewedIso: '2026-10-04T15:00:00.000Z',
      ownerName: 'Elena Rostova',
      hasDrift: false,
    },
    {
      id: 'sop-hipaa-04',
      code: 'SOP-HIPAA-04',
      title: 'PHI Encryption Key Rotation & Access Logging Protocol',
      confluenceSpace: 'CLIN-SEC',
      version: 'v4.0',
      lastReviewedIso: '2026-08-29T16:15:00.000Z',
      ownerName: 'Elena Rostova',
      hasDrift: false,
    },
    {
      id: 'sop-dora-11',
      code: 'SOP-DORA-11',
      title: 'ICT Third-Party Resilience & Failover Testing Standard',
      confluenceSpace: 'FIN-COMP',
      version: 'v1.6',
      lastReviewedIso: '2026-04-12T08:00:00.000Z', // > 180 days old
      ownerName: 'Elena Rostova',
      hasDrift: false,
    },
  ];

  const controls = [
    {
      id: 'ctrl-iso-739',
      code: 'ISO-13485 §7.3.9',
      framework: 'ISO 13485' as const,
      title: 'Control of Design and Development Changes',
      description:
        'Requires documented verification, validation, and independent approval prior to implementation of medical device software changes.',
      owner: 'Dr. Priya Nair',
      syncedToTeamworkGraph: true,
      lastSyncedIso: '2026-11-27T12:00:00.000Z',
    },
    {
      id: 'ctrl-fda-1110',
      code: '21 CFR §11.10(e)',
      framework: 'FDA 21 CFR Part 11' as const,
      title: 'Time-Stamped Audit Trails for Electronic Records',
      description:
        'Requires secure, computer-generated, tamper-evident audit trails recording operator entries and independent review actions.',
      owner: 'Dr. Priya Nair',
      syncedToTeamworkGraph: true,
      lastSyncedIso: '2026-11-27T12:00:00.000Z',
    },
    {
      id: 'ctrl-soc2-cc81',
      code: 'SOC 2 CC8.1',
      framework: 'SOC 2' as const,
      title: 'Authorized Infrastructure and Software Change Management',
      description:
        'Enforces separation of duties between code author and release approver along with tested rollback controls.',
      owner: 'Elena Rostova',
      syncedToTeamworkGraph: true,
      lastSyncedIso: '2026-11-27T11:45:00.000Z',
    },
    {
      id: 'ctrl-hipaa-164312',
      code: 'HIPAA §164.312(a)(2)',
      framework: 'HIPAA' as const,
      title: 'Technical Safeguards & ePHI Encryption Controls',
      description:
        'Mandates verified cryptographic protection and access audit trails for electronic Protected Health Information.',
      owner: 'Elena Rostova',
      syncedToTeamworkGraph: true,
      lastSyncedIso: '2026-11-26T18:10:00.000Z',
    },
    {
      id: 'ctrl-dora-art9',
      code: 'DORA Art. 9',
      framework: 'DORA' as const,
      title: 'Digital Operational Resilience Change Verification',
      description:
        'Requires ICT resilience impact evaluation, up-to-date recovery procedures, and third-party failover evidence.',
      owner: 'Elena Rostova',
      syncedToTeamworkGraph: true,
      lastSyncedIso: '2026-11-26T16:40:00.000Z',
    },
  ];

  const med422Base = {
    id: 'chg-med-422',
    issueKey: 'MED-422',
    title: 'Add 21 CFR Part 11 dual-signature timestamp lock to batch release portal',
    description:
      'Enforces cryptographic signature chaining and immutable audit timestamps on clinical lot disposition forms.',
    industry: 'MedTech' as const,
    framework: 'FDA 21 CFR Part 11' as const,
    riskLevel: 'High' as const,
    authorId: 'rev-marcus',
    approverId: 'rev-priya',
    approvalRationale:
      'Independent QA review completed against IQ/OQ validation scripts; all Part 11 signature constraints verified.',
    approvedAtIso: '2026-11-25T16:20:00.000Z',
    linkedSopIds: ['sop-08-1'],
    linkedControlIds: ['ctrl-fda-1110'],
    validationChecks: [
      {
        id: 'chk-422-1',
        source: 'Clinical Verification Suite' as const,
        name: 'OQ-11.10 Electronic Signature Integrity Suite',
        status: 'passed' as const,
        runAtIso: '2026-11-25T14:10:00.000Z',
        commitHash: '8a41f9c',
      },
      {
        id: 'chk-422-2',
        source: 'Bitbucket Pipelines' as const,
        name: 'Static Analysis & Audit Schema Regression',
        status: 'passed' as const,
        runAtIso: '2026-11-25T14:18:00.000Z',
        commitHash: '8a41f9c',
      },
    ],
    rollbackPlan:
      'Revert portal deployment tag to v4.11.2 via blue/green traffic switch and preserve append-only signature ledger table.',
    revision: 3,
    targetRelease: 'Q4-Clinical-4.12',
    updatedAtIso: '2026-11-25T17:05:00.000Z',
    dossier: null,
  };

  const med422Dossier = buildAuditDossier(
    med422Base,
    sops,
    reviewers,
    'Dr. Priya Nair',
    '2026-11-25T17:05:00.000Z'
  );

  const changes = [
    {
      id: 'chg-med-418',
      issueKey: 'MED-418',
      title: 'Upgrade infusion pump telemetry bridge to mutual TLS 1.3',
      description:
        'Replaces legacy TLS 1.2 session negotiation on ambulatory infusion telemetry gateway with mutual TLS 1.3 certificate pinning.',
      industry: 'MedTech' as const,
      framework: 'ISO 13485' as const,
      riskLevel: 'Critical' as const,
      authorId: 'rev-marcus',
      approverId: 'rev-marcus', // Intentional self-approval violation for judge demo
      linkedSopIds: ['sop-14-2'], // Stale + drifted SOP
      linkedControlIds: ['ctrl-iso-739', 'ctrl-fda-1110'],
      validationChecks: [
        {
          id: 'chk-418-1',
          source: 'Clinical Verification Suite' as const,
          name: 'Bench Telemetry Handshake Stress Test (48h)',
          status: 'passed' as const,
          runAtIso: '2026-11-26T22:15:00.000Z',
          commitHash: 'c72b09e',
        },
        {
          id: 'chk-418-2',
          source: 'Bitbucket Pipelines' as const,
          name: 'Firmware Memory & Watchdog Bounds Check',
          status: 'passed' as const,
          runAtIso: '2026-11-26T22:30:00.000Z',
          commitHash: 'c72b09e',
        },
      ],
      rollbackPlan:
        'Rollback firmware image to signed golden artifact v3.3.9 via staged canary ring and re-verify hospital Wi-Fi gateway handshake.',
      revision: 2,
      targetRelease: 'Q4-Device-3.4',
      updatedAtIso: '2026-11-27T08:15:00.000Z',
      dossier: null,
    },
    {
      id: 'chg-fin-209',
      issueKey: 'FIN-209',
      title: 'Automated wire-transfer velocity threshold adjustment for EU clearing',
      description:
        'Adjusts real-time velocity anomaly limits for SEPA Instant clearing rails to reduce false-positive holds during payroll windows.',
      industry: 'FinTech' as const,
      framework: 'SOC 2' as const,
      riskLevel: 'High' as const,
      authorId: 'rev-marcus',
      approverId: 'rev-elena',
      approvalRationale: 'Risk parameters reviewed with fraud ops; pending documented rollback playbook.',
      approvedAtIso: '2026-11-26T15:10:00.000Z',
      linkedSopIds: ['sop-fin-22'],
      linkedControlIds: ['ctrl-soc2-cc81'],
      validationChecks: [
        {
          id: 'chk-209-1',
          source: 'Bitbucket Pipelines' as const,
          name: 'SEPA Settlement Replay & Parity Suite',
          status: 'passed' as const,
          runAtIso: '2026-11-26T14:40:00.000Z',
          commitHash: '4d91a20',
        },
      ],
      rollbackPlan: '', // Missing rollback plan for High-risk SOC 2 change
      revision: 1,
      targetRelease: 'CorePay-2026.12',
      updatedAtIso: '2026-11-26T19:00:00.000Z',
      dossier: null,
    },
    {
      ...med422Base,
      dossier: med422Dossier,
    },
    {
      id: 'chg-hlth-114',
      issueKey: 'HLTH-114',
      title: 'Rotate EHR patient-intake KMS envelope keys to 90-day cadence',
      description:
        'Automates zero-downtime envelope key rotation for patient intake FHIR payloads across primary and disaster-recovery regions.',
      industry: 'Healthcare' as const,
      framework: 'HIPAA' as const,
      riskLevel: 'Medium' as const,
      authorId: 'rev-marcus',
      approverId: 'rev-elena',
      approvalRationale: 'Key rotation schedule and CloudHSM audit logging verified for HIPAA §164.312.',
      approvedAtIso: '2026-11-26T11:00:00.000Z',
      linkedSopIds: ['sop-hipaa-04'],
      linkedControlIds: ['ctrl-hipaa-164312'],
      validationChecks: [
        {
          id: 'chk-114-1',
          source: 'Penetration Test' as const,
          name: 'FHIR Payload Re-Encryption & Zero-Plaintext Verification',
          status: 'passed' as const,
          runAtIso: '2026-11-26T10:30:00.000Z',
          commitHash: 'e193f4b',
        },
      ],
      rollbackPlan:
        'Keep previous KMS key version enabled in decrypt-only mode for 30 days so any in-flight batches can be reprocessed safely.',
      revision: 2,
      targetRelease: 'EHR-Core-7.8',
      updatedAtIso: '2026-11-26T13:20:00.000Z',
      dossier: null, // All hard gates pass; only needs Audit Dossier -> Needs Review
    },
    {
      id: 'chg-fin-214',
      issueKey: 'FIN-214',
      title: 'Switch secondary settlement ledger failover to Frankfurt active-active cluster',
      description:
        'Migrates EU secondary ledger failover target to active-active replication under DORA operational resilience mandate.',
      industry: 'FinTech' as const,
      framework: 'DORA' as const,
      riskLevel: 'Critical' as const,
      authorId: 'rev-marcus',
      approverId: null, // Unassigned approver
      linkedSopIds: ['sop-dora-11'], // Stale SOP (> 180 days)
      linkedControlIds: ['ctrl-dora-art9', 'ctrl-soc2-cc81'],
      validationChecks: [
        {
          id: 'chk-214-1',
          source: 'QA Protocol' as const,
          name: 'Regional Chaos Failover Drill (RTO < 45s)',
          status: 'failed' as const,
          runAtIso: '2026-11-27T07:10:00.000Z',
          commitHash: 'b209d31',
        },
      ],
      rollbackPlan:
        'Drain Frankfurt read replicas and re-pin primary ledger traffic to Dublin cluster via Terraform DNS policy.',
      revision: 1,
      targetRelease: 'CorePay-2026.12',
      updatedAtIso: '2026-11-27T07:45:00.000Z',
      dossier: null,
    },
  ];

  const actionLogs = [
    {
      id: 'act-seed-1',
      channel: 'Rovo Agent' as const,
      action: 'evaluate_change_compliance' as const,
      issueKey: 'MED-418',
      executedAtIso: '2026-11-27T08:20:00.000Z',
      summary: 'MED-418 evaluated: Blocked (2/5 gates passed). Flagged self-approval and SOP-14.2 drift.',
      requestPayload: { issueKey: 'MED-418' },
      responsePayload: {
        ok: true,
        status: 'Blocked',
        blockers: [
          'Separation of Duties: Self-approval violation',
          'Confluence SOP Alignment: SOP-14.2 overdue & drift flagged',
        ],
      },
      mutatedState: false,
    },
    {
      id: 'act-seed-2',
      channel: 'Atlassian MCP' as const,
      action: 'query_teamwork_graph' as const,
      executedAtIso: '2026-11-27T09:05:00.000Z',
      summary: 'Queried Teamwork Graph: returned 5 regulatory control node(s).',
      requestPayload: { framework: 'ALL' },
      responsePayload: {
        ok: true,
        connector: 'veriship-compliance-graph-connector',
        syncedCount: 5,
      },
      mutatedState: false,
    },
  ];

  return {
    changes,
    sops,
    controls,
    reviewers,
    actionLogs,
  };
}
