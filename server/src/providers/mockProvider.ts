import { ProviderInput, ProviderResult } from '../types/index.js';

/** Implement this to plug in a real service such as Sumsub, Persona or Stripe Identity. */
export interface VerificationProvider {
  name: string;
  process(input: ProviderInput): Promise<ProviderResult>;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Sandbox provider. It does NOT look at the photos: OCR, face match and liveness are simulated.
 * It does check the expiry date the customer typed, and `scenario` forces a specific outcome.
 */
export class MockVerificationProvider implements VerificationProvider {
  name = 'Sandbox';

  constructor(private readonly delayMs = 1000) {}

  async process(input: ProviderInput): Promise<ProviderResult> {
    await new Promise((resolve) => setTimeout(resolve, this.delayMs));

    const result: ProviderResult = { ocrSuccess: true, livenessPassed: true, faceMatchScore: 98, signals: [] };
    // A document is still valid on the day it expires.
    const daysLeft = input.expiryDate ? (input.expiryDate.getTime() + DAY - Date.now()) / DAY : Infinity;

    if (input.scenario === 'EXPIRED_DOC' || daysLeft < 0) {
      result.signals.push({
        code: 'EXPIRED_DOC',
        severity: 'HIGH',
        description:
          daysLeft < 0
            ? `The document expired on ${input.expiryDate!.toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
              })}.`
            : 'The document is past its expiry date.',
      });
    } else if (daysLeft < 30) {
      result.signals.push({
        code: 'EXPIRING_SOON',
        severity: 'LOW',
        description: 'The document expires within 30 days.',
      });
    }

    if (input.scenario === 'NAME_MISMATCH') {
      const read = input.firstName.toLowerCase() === 'jordan' ? 'Morgan' : 'Jordan';
      result.signals.push({
        code: 'NAME_MISMATCH',
        severity: 'MEDIUM',
        description: `The customer entered "${input.firstName}" but the document reads "${read}".`,
      });
    }

    if (input.scenario === 'LIVENESS_FAIL') {
      result.livenessPassed = false;
      result.faceMatchScore = 32;
      result.signals.push({
        code: 'LIVENESS_FAILED',
        severity: 'CRITICAL',
        description: 'The selfie does not appear to be of a live person.',
      });
    }

    if (input.scenario === 'HIGH_RISK_IP') {
      result.signals.push({
        code: 'HIGH_RISK_IP',
        severity: 'HIGH',
        description: 'The submission came through an anonymising proxy or Tor.',
      });
    }

    return result;
  }
}
