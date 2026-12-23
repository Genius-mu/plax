export type Role = 'ADMIN' | 'REVIEWER' | 'DISABLED'
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type Status =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'OCR_SCANNING'
  | 'BIOMETRIC_MATCH'
  | 'RISK_SCORING'
  | 'APPROVED'
  | 'MANUAL_REVIEW'
  | 'REJECTED'
  | 'FAILED'

export interface User {
  id: string
  email: string
  fullName: string
  role: Role
  organizationName: string
  organizationSlug: string
}

export interface CaseDocument {
  id: string
  type: string
  documentNumber: string | null
  issueCountry: string
  expiryDate: string | null
}

export interface Case {
  id: string
  status: Status
  riskScore: number
  riskLevel: Severity
  rejectionReason: string | null
  lastError: string | null
  createdAt: string
  customer: { firstName: string; lastName: string; email: string; country: string }
  reviewer: { id: string; fullName: string } | null
  documents: CaseDocument[]
  riskSignals: { id: string; code: string; severity: Severity; description: string }[]
}

export interface LogEntry {
  id: string
  action: string
  targetId: string
  targetType: string
  targetName?: string | null
  payload: string | null
  ipAddress: string | null
  createdAt: string
  actor: { fullName: string } | null
}

export interface Dashboard {
  stats: {
    total: number
    approved: number
    rejected: number
    manualReview: number
    inProgress: number
    failed: number
    approvalRate: number | null
  }
  activity: { date: string; count: number }[]
}

export interface Member {
  id: string
  fullName: string
  email: string
  role: Role
}

export interface Pagination {
  page: number
  total: number
  totalPages: number
}
