import { prisma } from '../db/prisma.js';
import { AppError } from '../http.js';
import { announce } from './liveService.js';
import { isTerminalStatus, VerificationStatus } from '../domain/verification/verificationStatus.js';
import {
  InvalidVerificationTransitionError,
  VerificationStateMachine,
} from '../domain/verification/verificationStateMachine.js';

export interface TransitionOptions {
  actorId?: string;
  rejectionReason?: string;
  lastError?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

/**
 * The only place a verification's status changes. Enforces the state machine and tenant
 * boundary, and writes the audit entry in the same transaction.
 */
export async function transitionVerification(
  verificationId: string,
  organizationId: string,
  nextStatus: VerificationStatus,
  options: TransitionOptions = {}
) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.verification.findFirst({ where: { id: verificationId, organizationId } });
    if (!current) throw new AppError(404, 'NOT_FOUND', 'That case does not exist in your workspace.');

    const currentStatus = current.status as VerificationStatus;
    VerificationStateMachine.assertValidTransition(currentStatus, nextStatus);

    // Matching on the old status means two reviewers deciding at once cannot both succeed.
    const { count } = await tx.verification.updateMany({
      where: { id: verificationId, status: currentStatus },
      data: {
        status: nextStatus,
        ...(options.actorId && { reviewerId: options.actorId }),
        ...(options.rejectionReason && { rejectionReason: options.rejectionReason }),
        ...(options.lastError !== undefined && { lastError: options.lastError }),
        ...(isTerminalStatus(nextStatus) && { completedAt: new Date() }),
      },
    });
    if (count === 0) throw new InvalidVerificationTransitionError(currentStatus, nextStatus);

    await tx.auditLog.create({
      data: {
        organizationId,
        actorId: options.actorId ?? null,
        action: `VERIFICATION_TRANSITION_${nextStatus}`,
        targetType: 'VERIFICATION',
        targetId: verificationId,
        payload: JSON.stringify({
          previousStatus: currentStatus,
          newStatus: nextStatus,
          rejectionReason: options.rejectionReason ?? null,
          lastError: options.lastError ?? null,
          metadata: options.metadata ?? {},
        }),
        ipAddress: options.ipAddress,
      },
    });
  });
  announce(organizationId, verificationId, nextStatus);
}
