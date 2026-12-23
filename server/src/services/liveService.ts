import { EventEmitter } from 'node:events';
import { Response } from 'express';
import { VerificationStatus } from '../domain/verification/verificationStatus.js';

// In memory, so this works while Plax runs as one server. Several servers would need a shared
// channel such as Redis or Postgres LISTEN/NOTIFY here instead.
const bus = new EventEmitter().setMaxListeners(0);

const HEARTBEAT_MS = 20_000; // keeps proxies from closing a quiet connection
const MAX_MS = 10 * 60_000; // the browser then reconnects, which checks its access again

/** Tells everyone in the workspace that a case changed. Carries no customer details. */
export function announce(organizationId: string, id: string, status: VerificationStatus) {
  bus.emit(organizationId, { id, status });
}

export function streamChanges(organizationId: string, res: Response) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(': connected\n\n');

  const send = (change: object) => res.write(`data: ${JSON.stringify(change)}\n\n`);
  const heartbeat = setInterval(() => res.write(': still here\n\n'), HEARTBEAT_MS);
  const end = setTimeout(() => res.end(), MAX_MS);
  bus.on(organizationId, send);
  res.on('close', () => {
    bus.off(organizationId, send);
    clearInterval(heartbeat);
    clearTimeout(end);
  });
}
