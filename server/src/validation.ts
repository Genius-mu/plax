import { z } from 'zod';
import { ALL_VERIFICATION_STATUSES } from './domain/verification/verificationStatus.js';
import { DOCUMENT_TYPES, SANDBOX_SCENARIOS } from './types/index.js';

const text = (label: string, max = 100) =>
  z.string({ required_error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, `That is too long for ${label}.`);
const email = z.string({ required_error: 'Enter an email address.' }).trim().toLowerCase().email('Enter a valid email address.');
const newPassword = z.string().min(8, 'Use at least 8 characters for the password.').max(72, 'Use at most 72 characters.');
const country = z.string().regex(/^[A-Z]{2}$/, 'Choose a country.');
const page = z.coerce.number().int().min(1).catch(1);

export const registerSchema = z.object({
  fullName: text('your name'),
  organizationName: text('a workspace name', 60),
  email,
  password: newPassword,
});
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') });
export const passwordSchema = z.object({ current: z.string().min(1, 'Enter your current password.'), next: newPassword });
export const workspaceSchema = z.object({ name: text('a workspace name', 60) });

export const memberSchema = z.object({ fullName: text('their name'), email, role: z.enum(['ADMIN', 'REVIEWER']) });
export const roleSchema = z.object({ role: z.enum(['ADMIN', 'REVIEWER', 'DISABLED']) });

export const submissionSchema = z.object({
  firstName: text('your first name'),
  lastName: text('your last name'),
  email,
  country,
  documentType: z.enum(DOCUMENT_TYPES),
  documentNumber: text('the document number', 40),
  issueCountry: country,
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the expiry date.')
    .refine((d) => !Number.isNaN(Date.parse(d)), 'Enter a real expiry date.'),
  documentImage: z.string().min(1, 'Add a photo of your ID.'),
  selfieImage: z.string().min(1, 'Add a selfie.'),
  scenario: z.enum(SANDBOX_SCENARIOS).optional(),
});

export const decisionSchema = z
  .object({ decision: z.enum(['APPROVED', 'REJECTED']), reason: z.string().trim().max(500).optional() })
  .refine((d) => d.decision === 'APPROVED' || d.reason, 'Give a reason for the rejection.');

export const listSchema = z.object({
  status: z.enum(['IN_PROGRESS', ...ALL_VERIFICATION_STATUSES] as [string, ...string[]]).optional().catch(undefined),
  search: z.string().trim().max(100).optional().catch(undefined),
  page,
  limit: z.coerce.number().int().min(1).max(100).catch(20),
});
export const auditSchema = z.object({ all: z.string().optional().transform((v) => v === 'true'), page });
