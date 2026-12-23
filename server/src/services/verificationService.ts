import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { AppError } from '../http.js';
import { RiskEngine } from '../engine/riskEngine.js';
import { MockVerificationProvider, VerificationProvider } from '../providers/mockProvider.js';
import { IN_PROGRESS_STATUSES, VerificationStatus } from '../domain/verification/verificationStatus.js';
import { AuditService } from './auditService.js';
import { decodeImage, readStoredFile, saveFile } from './storageService.js';
import { transitionVerification } from './verificationTransitionService.js';
import { DocumentType, SandboxScenario, SELFIE, UserSession } from '../types/index.js';

const provider: VerificationProvider = new MockVerificationProvider();
const STEP_MS = 700;
const pause = () => new Promise((resolve) => setTimeout(resolve, STEP_MS));

export interface Submission {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  documentType: DocumentType;
  documentNumber: string;
  issueCountry: string;
  expiryDate: string;
  documentImage: string;
  selfieImage: string;
  scenario?: SandboxScenario;
}

const details = {
  customer: true,
  reviewer: { select: { id: true, fullName: true } },
  documents: { orderBy: { createdAt: 'asc' } },
  riskSignals: true,
} satisfies Prisma.VerificationInclude;

export class VerificationService {
  /** True while no real identity service is plugged in, i.e. results are simulated. */
  static readonly isSandbox = provider instanceof MockVerificationProvider;

  static async submit(organizationId: string, input: Submission, ipAddress?: string) {
    const documentImage = decodeImage(input.documentImage, 'photo of your ID');
    const selfieImage = decodeImage(input.selfieImage, 'selfie');

    const id = randomUUID();
    const documentKey = `${organizationId}/${id}/document.${documentImage.extension}`;
    const selfieKey = `${organizationId}/${id}/selfie.${selfieImage.extension}`;
    await Promise.all([saveFile(documentKey, documentImage.data), saveFile(selfieKey, selfieImage.data)]);

    // Same email with a different name is a different customer record, so a public form
    // can never rewrite the name on someone's earlier cases.
    const who = { organizationId, email: input.email, firstName: input.firstName, lastName: input.lastName };
    const customer =
      (await prisma.customer.findFirst({ where: who })) ??
      (await prisma.customer.create({ data: { ...who, country: input.country } }));

    await prisma.verification.create({
      data: {
        id,
        organizationId,
        customerId: customer.id,
        status: 'SUBMITTED',
        submittedAt: new Date(),
        documents: {
          create: [
            {
              type: input.documentType,
              documentNumber: input.documentNumber,
              issueCountry: input.issueCountry,
              expiryDate: new Date(input.expiryDate),
              storageKey: documentKey,
            },
            { type: SELFIE, issueCountry: input.issueCountry, storageKey: selfieKey },
          ],
        },
      },
    });
    await AuditService.logEvent({
      organizationId,
      action: 'VERIFICATION_SUBMITTED',
      targetType: 'VERIFICATION',
      targetId: id,
      payload: { documentType: input.documentType, ...(input.scenario && { sandboxScenario: input.scenario }) },
      ipAddress,
    });

    void this.runChecks(id, organizationId, input.scenario);
    return { id };
  }

  /** Runs in the background after a submission or a retry. Never throws. */
  private static async runChecks(id: string, organizationId: string, scenario?: SandboxScenario) {
    const move = (status: VerificationStatus, options = {}) => transitionVerification(id, organizationId, status, options);
    try {
      await move('PROCESSING', { lastError: null });
      const verification = await prisma.verification.update({
        where: { id },
        data: { attemptCount: { increment: 1 }, lastAttemptAt: new Date() },
        include: { customer: true, documents: true },
      });
      const document = verification.documents.find((d) => d.type !== SELFIE);
      if (!document) throw new Error('No ID document on this case.');

      await move('OCR_SCANNING');
      const result = await provider.process({
        firstName: verification.customer.firstName,
        lastName: verification.customer.lastName,
        documentNumber: document.documentNumber ?? '',
        expiryDate: document.expiryDate,
        scenario,
      });

      await move('BIOMETRIC_MATCH');
      await pause();
      await move('RISK_SCORING');
      await pause();

      const risk = RiskEngine.evaluate(result.signals, result.faceMatchScore, result.livenessPassed);
      await prisma.$transaction([
        prisma.riskSignal.deleteMany({ where: { verificationId: id } }),
        prisma.riskSignal.createMany({ data: result.signals.map((s) => ({ ...s, verificationId: id })) }),
        prisma.verificationDocument.update({ where: { id: document.id }, data: { ocrVerified: result.ocrSuccess } }),
        prisma.verification.update({
          where: { id },
          data: { riskScore: risk.riskScore, riskLevel: risk.riskLevel },
        }),
      ]);

      await move(risk.recommendedStatus, {
        ...(risk.recommendedStatus === 'REJECTED' && {
          rejectionReason: result.signals.map((s) => s.description).join(' ') || 'The risk score was too high.',
        }),
        metadata: { riskScore: risk.riskScore, faceMatchScore: result.faceMatchScore, livenessPassed: result.livenessPassed },
      });
    } catch (err: any) {
      console.error(`Checks failed for verification ${id}:`, err);
      await move('FAILED', { lastError: err?.message ?? 'Unknown error' }).catch((e) =>
        console.error(`Could not mark ${id} as failed:`, e)
      );
    }
  }

  /** Cases that were mid-check when the server stopped would otherwise hang forever. */
  static async recoverInterrupted() {
    const stuck = await prisma.verification.findMany({ where: { status: { in: IN_PROGRESS_STATUSES } } });
    for (const v of stuck) {
      if (v.status === 'SUBMITTED') {
        void this.runChecks(v.id, v.organizationId);
      } else {
        await transitionVerification(v.id, v.organizationId, 'FAILED', {
          lastError: 'The server restarted while this case was being checked.',
        });
      }
    }
  }

  static async retry(id: string, actor: UserSession, ipAddress?: string) {
    const verification = await this.getOrThrow(id, actor.organizationId);
    if (verification.status !== 'FAILED') {
      throw new AppError(409, 'NOT_FAILED', 'Only cases whose checks failed can be run again.');
    }
    await AuditService.logEvent({
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: 'VERIFICATION_RETRIED',
      targetType: 'VERIFICATION',
      targetId: id,
      ipAddress,
    });
    void this.runChecks(id, actor.organizationId);
  }

  static async decide(
    id: string,
    actor: UserSession,
    decision: 'APPROVED' | 'REJECTED',
    reason: string | undefined,
    ipAddress?: string
  ) {
    await transitionVerification(id, actor.organizationId, decision, {
      actorId: actor.userId,
      rejectionReason: decision === 'REJECTED' ? reason : undefined,
      ipAddress,
    });
    // Oldest first, so the reviewer can go straight to whoever has waited longest.
    const next = await prisma.verification.findFirst({
      where: { organizationId: actor.organizationId, status: 'MANUAL_REVIEW' },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return { nextId: next?.id ?? null };
  }

  static async list(
    organizationId: string,
    { status, search, page, limit }: { status?: string; search?: string; page: number; limit: number }
  ) {
    const where: Prisma.VerificationWhereInput = { organizationId };
    if (status) where.status = status === 'IN_PROGRESS' ? { in: IN_PROGRESS_STATUSES } : status;
    if (search) {
      // Every word must match something, so "john doe" finds John Doe.
      where.AND = search.split(/\s+/).map((word) => ({
        OR: [
          { customer: { firstName: { contains: word } } },
          { customer: { lastName: { contains: word } } },
          { customer: { email: { contains: word } } },
          { documents: { some: { documentNumber: { contains: word } } } },
          { id: { startsWith: word.replace(/^#/, '') } },
        ],
      }));
    }
    const [total, data] = await Promise.all([
      prisma.verification.count({ where }),
      prisma.verification.findMany({
        where,
        include: details,
        // The review queue is worked oldest first; everything else shows newest first.
        orderBy: { createdAt: status === 'MANUAL_REVIEW' ? 'asc' : 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  }

  static async getOrThrow(id: string, organizationId: string) {
    const verification = await prisma.verification.findFirst({ where: { id, organizationId }, include: details });
    if (!verification) throw new AppError(404, 'NOT_FOUND', 'That case does not exist in your workspace.');
    return verification;
  }

  static async getFile(id: string, documentId: string, organizationId: string) {
    const doc = await prisma.verificationDocument.findFirst({
      where: { id: documentId, verificationId: id, verification: { organizationId } },
    });
    const data = doc && (await readStoredFile(doc.storageKey));
    if (!data) throw new AppError(404, 'NO_FILE', 'There is no photo on file.');
    return { data, extension: doc.storageKey.split('.').pop()! };
  }

  /** What the customer may see: no scores, signals or reviewer notes. */
  static async publicStatus(id: string) {
    const v = await prisma.verification.findUnique({
      where: { id },
      select: { status: true, submittedAt: true, organization: { select: { name: true, slug: true } } },
    });
    if (!v) throw new AppError(404, 'NOT_FOUND', 'We could not find that verification. Check the link.');
    return v;
  }
}
