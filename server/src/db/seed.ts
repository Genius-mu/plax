import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma.js';
import { specimenDocument, specimenSelfie } from './specimen.js';
import { saveFile } from '../services/storageService.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DOC_NAMES: Record<string, string> = {
  PASSPORT: 'Passport',
  DRIVERS_LICENSE: "Driver's licence",
  NATIONAL_ID: 'National ID card',
};

const SIGNALS = {
  NAME_MISMATCH: { severity: 'MEDIUM', score: 25, text: 'The name entered does not match the name read from the document.' },
  EXPIRED_DOC: { severity: 'HIGH', score: 45, text: 'The document is past its expiry date.' },
  HIGH_RISK_IP: { severity: 'HIGH', score: 45, text: 'The submission came through an anonymising proxy or Tor.' },
  LIVENESS_FAILED: { severity: 'CRITICAL', score: 100, text: 'The selfie does not appear to be of a live person.' },
} as const;
type Signal = keyof typeof SIGNALS;

// name, country, document, hours ago, status, signal
const CASES: Array<[string, string, string, string, number, string, Signal?]> = [
  ['Tobi', 'Adeyemi', 'NG', 'NATIONAL_ID', 2, 'APPROVED'],
  ['Alex', 'Smith', 'GB', 'DRIVERS_LICENSE', 3, 'MANUAL_REVIEW', 'NAME_MISMATCH'],
  ['Amina', 'Bello', 'NG', 'PASSPORT', 7, 'MANUAL_REVIEW', 'EXPIRED_DOC'],
  ['John', 'Doe', 'US', 'PASSPORT', 20, 'APPROVED'],
  ['Kwame', 'Mensah', 'GH', 'PASSPORT', 27, 'MANUAL_REVIEW', 'HIGH_RISK_IP'],
  ['Elena', 'Rodriguez', 'ES', 'NATIONAL_ID', 31, 'REJECTED', 'LIVENESS_FAILED'],
  ['Chidinma', 'Okafor', 'NG', 'DRIVERS_LICENSE', 50, 'APPROVED'],
  ['Lukas', 'Weber', 'DE', 'NATIONAL_ID', 74, 'APPROVED'],
  ['Wanjiru', 'Kamau', 'KE', 'PASSPORT', 78, 'APPROVED'],
  ['Marie', 'Tremblay', 'CA', 'PASSPORT', 100, 'APPROVED'],
  ['Daniel', 'Hughes', 'GB', 'PASSPORT', 126, 'REJECTED', 'EXPIRED_DOC'],
  ['Fatima', 'Sani', 'NG', 'NATIONAL_ID', 150, 'APPROVED'],
  ['Thabo', 'Nkosi', 'ZA', 'DRIVERS_LICENSE', 200, 'APPROVED'],
  ['Emeka', 'Eze', 'NG', 'PASSPORT', 245, 'APPROVED'],
];
const SKIN = ['#8d5a3b', '#e3b38f', '#6f432a', '#c98e66'];
const HAIR = ['#1b1512', '#5a3d28', '#241a17', '#2f2622'];
const SHIRT = ['#35618e', '#8a4b3f', '#3f6f5a', '#5b5480'];

async function seed() {
  if (process.argv.includes('--if-empty') && (await prisma.organization.count()) > 0) {
    console.log('The database already has data, so nothing was changed.');
    return;
  }

  await prisma.auditLog.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const org = await prisma.organization.create({ data: { name: 'Plax Demo', slug: 'demo' } });
  const passwordHash = await bcrypt.hash('password123', 10);
  await prisma.user.create({
    data: { organizationId: org.id, email: 'admin@plax.io', fullName: 'Mustapha Adegbite', passwordHash, role: 'ADMIN' },
  });
  const reviewer = await prisma.user.create({
    data: { organizationId: org.id, email: 'reviewer@plax.io', fullName: 'Sarah Jenkins', passwordHash, role: 'REVIEWER' },
  });

  for (const [i, [firstName, lastName, country, type, hoursAgo, status, code]] of CASES.entries()) {
    const id = randomUUID();
    const createdAt = new Date(Date.now() - hoursAgo * HOUR);
    const checkedAt = new Date(createdAt.getTime() + 3000);
    const signal = code && SIGNALS[code];
    const byPerson = status === 'REJECTED' && code !== 'LIVENESS_FAILED';
    const decidedAt = byPerson ? new Date(createdAt.getTime() + HOUR) : checkedAt;
    const expiryDate = new Date(Date.now() + (code === 'EXPIRED_DOC' ? -120 : 700 + i * 90) * DAY);
    const number = `${country}${String(4820193 + i * 73_517)}`;
    const rejectionReason = status === 'REJECTED' ? signal!.text : null;

    const person = {
      firstName: code === 'NAME_MISMATCH' ? 'Jordan' : firstName,
      lastName,
      country,
      number,
      type: DOC_NAMES[type],
      expiry: expiryDate.toISOString().slice(0, 10),
      skin: SKIN[country === 'GB' || country === 'DE' || country === 'US' || country === 'CA' ? 1 : country === 'ES' ? 3 : i % 2 ? 2 : 0],
      hair: HAIR[i % 4],
      shirt: SHIRT[i % 4],
    };
    await saveFile(`${org.id}/${id}/document.svg`, specimenDocument(person));
    await saveFile(`${org.id}/${id}/selfie.svg`, specimenSelfie(person));

    await prisma.verification.create({
      data: {
        id,
        organization: { connect: { id: org.id } },
        customer: {
          create: {
            organizationId: org.id,
            firstName,
            lastName,
            country,
            email: `${firstName}.${lastName}@example.com`.toLowerCase(),
          },
        },
        ...(byPerson && { reviewer: { connect: { id: reviewer.id } } }),
        status,
        riskScore: signal?.score ?? 0,
        riskLevel: signal?.severity ?? 'LOW',
        rejectionReason,
        createdAt,
        submittedAt: createdAt,
        completedAt: status === 'MANUAL_REVIEW' ? null : decidedAt,
        documents: {
          create: [
            { type, documentNumber: number, issueCountry: country, expiryDate, ocrVerified: true, storageKey: `${org.id}/${id}/document.svg` },
            { type: 'SELFIE', issueCountry: country, storageKey: `${org.id}/${id}/selfie.svg` },
          ],
        },
        ...(signal && { riskSignals: { create: [{ code: code!, severity: signal.severity, description: signal.text }] } }),
      },
    });

    const log = (action: string, at: Date, payload: object, actorId?: string) => ({
      organizationId: org.id,
      actorId,
      action,
      targetType: 'VERIFICATION',
      targetId: id,
      createdAt: at,
      payload: JSON.stringify(payload),
    });
    const checks = { metadata: { riskScore: signal?.score ?? 0, faceMatchScore: code === 'LIVENESS_FAILED' ? 32 : 98, livenessPassed: code !== 'LIVENESS_FAILED' } };
    await prisma.auditLog.createMany({
      data: [
        log('VERIFICATION_SUBMITTED', createdAt, { documentType: type }),
        log(`VERIFICATION_TRANSITION_${byPerson ? 'MANUAL_REVIEW' : status}`, checkedAt, { ...checks, rejectionReason: byPerson ? null : rejectionReason }),
        ...(byPerson ? [log('VERIFICATION_TRANSITION_REJECTED', decidedAt, { rejectionReason }, reviewer.id)] : []),
      ],
    });
  }

  console.log('Added a demo workspace with 14 cases.');
  console.log('  Admin:    admin@plax.io / password123');
  console.log('  Reviewer: reviewer@plax.io / password123');
}

seed()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
