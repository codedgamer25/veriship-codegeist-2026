import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex } from './sha256';
import {
  buildAuditDossier,
  evaluateChangeCompliance,
  executeForgeAction,
} from './complianceEngine';
import { createSeedWorkspaceState, SEED_REFERENCE_NOW_ISO } from './seedData';

test('sha256Hex matches standard NIST FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('MED-418 starts Blocked due to self-approval, stale/drifted SOP, and missing dossier', () => {
  const state = createSeedWorkspaceState();
  const med418 = state.changes.find((c) => c.issueKey === 'MED-418')!;
  const evalResult = evaluateChangeCompliance(
    med418,
    state.sops,
    state.reviewers,
    SEED_REFERENCE_NOW_ISO
  );

  assert.equal(evalResult.status, 'Blocked');
  assert.equal(evalResult.passedCount, 2);
  assert.equal(evalResult.totalCount, 5);
  assert.equal(
    evalResult.gates.find((g) => g.id === 'separation_of_duties')?.status,
    'failed'
  );
  assert.equal(
    evalResult.gates.find((g) => g.id === 'sop_freshness')?.status,
    'failed'
  );
});

test('MED-422 starts Ready to Ship with all 5 gates passed and sealed SHA-256 dossier', () => {
  const state = createSeedWorkspaceState();
  const med422 = state.changes.find((c) => c.issueKey === 'MED-422')!;
  const evalResult = evaluateChangeCompliance(
    med422,
    state.sops,
    state.reviewers,
    SEED_REFERENCE_NOW_ISO
  );

  assert.equal(evalResult.status, 'Ready to Ship');
  assert.equal(evalResult.passedCount, 5);
  assert.equal(evalResult.readinessPercent, 100);
  assert.ok(med422.dossier && med422.dossier.sha256.length === 64);
});

test('Rovo & MCP actions reject self-approval and remediate MED-418 end-to-end to Ready to Ship', () => {
  let state = createSeedWorkspaceState();

  // Attempt self-approval -> must fail without mutating
  const selfApproval = executeForgeAction(
    state,
    'Rovo Agent',
    'record_independent_approval',
    { issueKey: 'MED-418', approverId: 'rev-marcus' },
    SEED_REFERENCE_NOW_ISO
  );
  assert.equal(selfApproval.log.mutatedState, false);
  assert.equal(selfApproval.log.responsePayload.ok, false);

  // Step 1: Independent approval by Dr. Priya Nair
  const step1 = executeForgeAction(
    state,
    'Rovo Agent',
    'record_independent_approval',
    {
      issueKey: 'MED-418',
      approverId: 'rev-priya',
      rationale: 'Verified TLS 1.3 bench stability and certificate pinning.',
    },
    SEED_REFERENCE_NOW_ISO
  );
  assert.equal(step1.log.mutatedState, true);
  state = step1.nextState;

  // Step 2: Refresh outdated/drifted SOP-14.2
  const step2 = executeForgeAction(
    state,
    'Atlassian MCP',
    'refresh_sop_attestation',
    { sopId: 'sop-14-2' },
    SEED_REFERENCE_NOW_ISO
  );
  assert.equal(step2.log.mutatedState, true);
  state = step2.nextState;

  // Step 3: Generate tamper-evident Confluence Audit Dossier
  const step3 = executeForgeAction(
    state,
    'Rovo Agent',
    'generate_audit_dossier',
    { issueKey: 'MED-418' },
    SEED_REFERENCE_NOW_ISO
  );
  assert.equal(step3.log.mutatedState, true);
  state = step3.nextState;

  const updated = state.changes.find((c) => c.issueKey === 'MED-418')!;
  const finalEval = evaluateChangeCompliance(
    updated,
    state.sops,
    state.reviewers,
    SEED_REFERENCE_NOW_ISO
  );

  assert.equal(finalEval.status, 'Ready to Ship');
  assert.equal(finalEval.passedCount, 5);
  assert.equal(finalEval.blockers.length, 0);
  assert.equal(updated.dossier?.revisionSnapshot, updated.revision);
});

test('Audit dossier becomes stale warning if revision advances after sealing', () => {
  const state = createSeedWorkspaceState();
  const hlth = state.changes.find((c) => c.issueKey === 'HLTH-114')!;
  const dossier = buildAuditDossier(hlth, state.sops, state.reviewers, 'Elena Rostova', SEED_REFERENCE_NOW_ISO);
  const sealed = { ...hlth, dossier };

  const evalSealed = evaluateChangeCompliance(sealed, state.sops, state.reviewers, SEED_REFERENCE_NOW_ISO);
  assert.equal(evalSealed.status, 'Ready to Ship');

  const modifiedAfterSeal = { ...sealed, revision: sealed.revision + 1 };
  const evalStale = evaluateChangeCompliance(modifiedAfterSeal, state.sops, state.reviewers, SEED_REFERENCE_NOW_ISO);
  assert.equal(evalStale.status, 'Needs Review');
  assert.equal(evalStale.gates.find((g) => g.id === 'audit_dossier')?.status, 'warning');
});
