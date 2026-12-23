import { prisma } from '../db/prisma.js';
import { IN_PROGRESS_STATUSES, VerificationStatus } from '../domain/verification/verificationStatus.js';

const DAYS = 14;

export async function getDashboard(organizationId: string) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (DAYS - 1));

  const [groups, recent] = await Promise.all([
    prisma.verification.groupBy({ by: ['status'], where: { organizationId }, _count: true }),
    prisma.verification.findMany({
      where: { organizationId, createdAt: { gte: since } },
      select: { createdAt: true },
    }),
  ]);

  const count = (...statuses: VerificationStatus[]) =>
    groups.filter((g) => statuses.includes(g.status as VerificationStatus)).reduce((sum, g) => sum + g._count, 0);
  const approved = count('APPROVED');
  const rejected = count('REJECTED');

  const activity = Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(since);
    day.setDate(day.getDate() + i);
    return { date: day.toISOString(), count: recent.filter((v) => v.createdAt.toDateString() === day.toDateString()).length };
  });

  return {
    stats: {
      total: groups.reduce((sum, g) => sum + g._count, 0),
      approved,
      rejected,
      manualReview: count('MANUAL_REVIEW'),
      inProgress: count(...IN_PROGRESS_STATUSES),
      failed: count('FAILED'),
      approvalRate: approved + rejected > 0 ? Math.round((approved / (approved + rejected)) * 100) : null,
    },
    activity,
  };
}
