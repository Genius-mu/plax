import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RiskEngine } from '../engine/riskEngine.js';
import { MockVerificationProvider } from '../providers/mockProvider.js';
import { SandboxScenario } from '../types/index.js';

const DAY = 86_400_000;
const provider = new MockVerificationProvider(0);

async function outcome(input: { scenario?: SandboxScenario; expiresInDays?: number }) {
  const result = await provider.process({
    firstName: 'Ada',
    lastName: 'Obi',
    documentNumber: 'A1234567',
    expiryDate: new Date(Date.now() + (input.expiresInDays ?? 1000) * DAY),
    scenario: input.scenario,
  });
  const risk = RiskEngine.evaluate(result.signals, result.faceMatchScore, result.livenessPassed);
  return { status: risk.recommendedStatus, codes: result.signals.map((s) => s.code) };
}

test('a clean submission is approved', async () => {
  assert.deepEqual(await outcome({}), { status: 'APPROVED', codes: [] });
});

test('an expiry date in the past goes to a reviewer, with no scenario needed', async () => {
  assert.deepEqual(await outcome({ expiresInDays: -5 }), { status: 'MANUAL_REVIEW', codes: ['EXPIRED_DOC'] });
});

test('a document close to expiry is noted but still approved', async () => {
  assert.deepEqual(await outcome({ expiresInDays: 10 }), { status: 'APPROVED', codes: ['EXPIRING_SOON'] });
});

test('sandbox scenarios give the outcome they promise', async () => {
  assert.equal((await outcome({ scenario: 'SUCCESS' })).status, 'APPROVED');
  assert.equal((await outcome({ scenario: 'NAME_MISMATCH' })).status, 'MANUAL_REVIEW');
  assert.equal((await outcome({ scenario: 'EXPIRED_DOC' })).status, 'MANUAL_REVIEW');
  assert.equal((await outcome({ scenario: 'HIGH_RISK_IP' })).status, 'MANUAL_REVIEW');
  assert.equal((await outcome({ scenario: 'LIVENESS_FAIL' })).status, 'REJECTED');
});

test('a document is still valid on the day it expires', async () => {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const { signals } = await provider.process({ firstName: 'Ada', lastName: 'Obi', documentNumber: 'A1', expiryDate: today });
  assert.deepEqual(signals.map((s) => s.code), ['EXPIRING_SOON']);
});

test('two serious signals together are rejected', () => {
  const risk = RiskEngine.evaluate([{ severity: 'HIGH' }, { severity: 'HIGH' }], 98, true);
  assert.equal(risk.recommendedStatus, 'REJECTED');
});
