import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  InvalidVerificationTransitionError,
  VerificationStateMachine as Machine,
} from '../domain/verification/verificationStateMachine.js';
import { VerificationStatus } from '../domain/verification/verificationStatus.js';

const allowed: Array<[VerificationStatus, VerificationStatus]> = [
  ['DRAFT', 'SUBMITTED'],
  ['SUBMITTED', 'PROCESSING'],
  ['PROCESSING', 'OCR_SCANNING'],
  ['OCR_SCANNING', 'BIOMETRIC_MATCH'],
  ['BIOMETRIC_MATCH', 'RISK_SCORING'],
  ['RISK_SCORING', 'APPROVED'],
  ['RISK_SCORING', 'MANUAL_REVIEW'],
  ['RISK_SCORING', 'REJECTED'],
  ['RISK_SCORING', 'FAILED'],
  ['MANUAL_REVIEW', 'APPROVED'],
  ['MANUAL_REVIEW', 'REJECTED'],
  ['FAILED', 'PROCESSING'], // retry
];

const forbidden: Array<[VerificationStatus, VerificationStatus]> = [
  ['APPROVED', 'PROCESSING'],
  ['APPROVED', 'REJECTED'],
  ['APPROVED', 'SUBMITTED'],
  ['REJECTED', 'PROCESSING'],
  ['REJECTED', 'APPROVED'],
  ['REJECTED', 'SUBMITTED'],
  ['SUBMITTED', 'APPROVED'],
  ['SUBMITTED', 'REJECTED'],
  ['PROCESSING', 'APPROVED'],
  ['OCR_SCANNING', 'APPROVED'],
  ['BIOMETRIC_MATCH', 'APPROVED'],
];

for (const [from, to] of allowed) {
  test(`${from} can become ${to}`, () => {
    assert.ok(Machine.canTransition(from, to));
    assert.doesNotThrow(() => Machine.assertValidTransition(from, to));
  });
}

for (const [from, to] of forbidden) {
  test(`${from} cannot become ${to}`, () => {
    assert.ok(!Machine.canTransition(from, to));
    assert.throws(() => Machine.assertValidTransition(from, to), InvalidVerificationTransitionError);
  });
}

test('approved and rejected are final', () => {
  assert.deepEqual(Machine.getValidNextStates('APPROVED'), []);
  assert.deepEqual(Machine.getValidNextStates('REJECTED'), []);
});

test('an unknown status is denied', () => {
  assert.ok(!Machine.canTransition('UNKNOWN' as VerificationStatus, 'APPROVED'));
});
