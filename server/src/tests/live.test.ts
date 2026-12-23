import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { announce, streamChanges } from '../services/liveService.js';

function fakeResponse() {
  const sent: string[] = [];
  const res = Object.assign(new EventEmitter(), { set() {}, flushHeaders() {}, end() {}, write: (s: string) => sent.push(s) });
  return { res, sent };
}

test('changes reach only the workspace they belong to, and stop after disconnecting', () => {
  const a = fakeResponse();
  const b = fakeResponse();
  streamChanges('org-a', a.res as any);
  streamChanges('org-b', b.res as any);

  announce('org-a', 'case-1', 'MANUAL_REVIEW');
  assert.equal(a.sent.at(-1), 'data: {"id":"case-1","status":"MANUAL_REVIEW"}\n\n');
  assert.equal(b.sent.length, 1); // just the greeting

  a.res.emit('close');
  b.res.emit('close');
  announce('org-a', 'case-1', 'APPROVED');
  assert.equal(a.sent.length, 2);
});
