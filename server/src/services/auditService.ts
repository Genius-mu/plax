import { prisma } from '../db/prisma.js';

/** Steps the engine takes by itself; hidden from the default audit view. */
const ROUTINE_ACTIONS = ['PROCESSING', 'OCR_SCANNING', 'BIOMETRIC_MATCH', 'RISK_SCORING'].map(
  (s) => `VERIFICATION_TRANSITION_${s}`
);

export class AuditService {
  static async logEvent(params: {
    organizationId: string;
    actorId?: string;
    action: string;
    targetType: string;
    targetId: string;
    payload?: Record<string, unknown>;
    ipAddress?: string;
  }) {
    const { payload, ...rest } = params;
    await prisma.auditLog.create({ data: { ...rest, payload: payload ? JSON.stringify(payload) : null } });
  }

  static async getLogs(organizationId: string, { all, page, limit }: { all: boolean; page: number; limit: number }) {
    const where = { organizationId, ...(all ? {} : { action: { notIn: ROUTINE_ACTIONS } }) };
    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, fullName: true, email: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // Attach customer names so the log can say who a case is about.
    const ids = [...new Set(logs.filter((l) => l.targetType === 'VERIFICATION').map((l) => l.targetId))];
    const cases = await prisma.verification.findMany({
      where: { id: { in: ids }, organizationId },
      select: { id: true, customer: { select: { firstName: true, lastName: true } } },
    });
    const names = new Map(cases.map((c) => [c.id, `${c.customer.firstName} ${c.customer.lastName}`]));

    return {
      data: logs.map((l) => ({ ...l, targetName: names.get(l.targetId) ?? null })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  static async getCaseHistory(organizationId: string, verificationId: string) {
    return prisma.auditLog.findMany({
      where: { organizationId, targetType: 'VERIFICATION', targetId: verificationId, action: { notIn: ROUTINE_ACTIONS } },
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }
}
