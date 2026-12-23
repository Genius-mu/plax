export type { VerificationStatus } from '../domain/verification/verificationStatus.js';

/** DISABLED keeps the person in the audit history but blocks sign-in. */
export type Role = 'ADMIN' | 'REVIEWER' | 'DISABLED';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type SignalSeverity = RiskLevel;

export const DOCUMENT_TYPES = ['PASSPORT', 'DRIVERS_LICENSE', 'NATIONAL_ID'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Stored alongside the ID in VerificationDocument, so the reviewer can compare the two. */
export const SELFIE = 'SELFIE';

export const SANDBOX_SCENARIOS = ['SUCCESS', 'EXPIRED_DOC', 'NAME_MISMATCH', 'LIVENESS_FAIL', 'HIGH_RISK_IP'] as const;
export type SandboxScenario = (typeof SANDBOX_SCENARIOS)[number];

export interface UserSession {
  userId: string;
  email: string;
  fullName: string;
  role: Role;
  organizationId: string;
}

export interface ProviderInput {
  firstName: string;
  lastName: string;
  documentNumber: string;
  expiryDate?: Date | null;
  scenario?: SandboxScenario;
}

export interface ProviderSignal {
  code: string;
  severity: SignalSeverity;
  description: string;
}

export interface ProviderResult {
  ocrSuccess: boolean;
  livenessPassed: boolean;
  faceMatchScore: number; // 0 to 100
  signals: ProviderSignal[];
}
