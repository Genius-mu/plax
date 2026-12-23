import type { LogEntry, Status } from './types'

export type Tone = 'ok' | 'review' | 'wait' | 'bad'

const CHECKING = { label: 'Checking', tone: 'wait' } as const
const STATUS: Record<Status, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Not submitted', tone: 'wait' },
  SUBMITTED: CHECKING,
  PROCESSING: CHECKING,
  OCR_SCANNING: CHECKING,
  BIOMETRIC_MATCH: CHECKING,
  RISK_SCORING: CHECKING,
  MANUAL_REVIEW: { label: 'Needs review', tone: 'review' },
  APPROVED: { label: 'Approved', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
  FAILED: { label: 'Check failed', tone: 'bad' },
}
export const statusInfo = (s: Status) => STATUS[s]
export const isChecking = (s: Status) => STATUS[s] === CHECKING

const SIGNALS: Record<string, string> = {
  NAME_MISMATCH: 'Name does not match',
  EXPIRED_DOC: 'Expired document',
  EXPIRING_SOON: 'Expires soon',
  LIVENESS_FAILED: 'Selfie check failed',
  HIGH_RISK_IP: 'Risky connection',
}
export const signalLabel = (code: string) => SIGNALS[code] ?? sentence(code)

const DOCUMENTS: Record<string, string> = {
  PASSPORT: 'Passport',
  DRIVERS_LICENSE: "Driver's licence",
  NATIONAL_ID: 'National ID card',
}
export const documentLabel = (type: string) => DOCUMENTS[type] ?? sentence(type)
export const documentTypes = Object.entries(DOCUMENTS).map(([value, label]) => ({ value, label }))

function sentence(code: string) {
  const s = code.replaceAll('_', ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const CODES =
  'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'
const names = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (code: string) => {
  try {
    return names.of(code) ?? code
  } catch {
    return code
  }
}
export const countries = CODES.split(' ')
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name))

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
/** For dates with no time, such as an expiry date: the same day in every time zone. */
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.round(hours / 24)
  return days < 14 ? `${days} day${days === 1 ? '' : 's'} ago` : formatDate(iso)
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const ROLES: Record<string, string> = { ADMIN: 'an admin', REVIEWER: 'a reviewer' }

/** Turns an audit entry into a sentence. `subject` is the customer, or "this case" on the case page. */
export function describeLog(log: LogEntry, subject = log.targetName ?? `case ${log.targetId.slice(0, 8)}`) {
  const who = log.actor?.fullName ?? 'Plax'
  let p: any = {}
  try {
    p = JSON.parse(log.payload ?? '{}') ?? {}
  } catch {
    // An unreadable payload only costs the extra detail.
  }
  const reason = p.rejectionReason ?? undefined
  switch (log.action) {
    case 'VERIFICATION_SUBMITTED':
      return { text: `${documentLabel(p.documentType ?? 'ID')} submitted for ${subject}` }
    case 'VERIFICATION_TRANSITION_APPROVED':
      return { text: `${who} approved ${subject}` }
    case 'VERIFICATION_TRANSITION_REJECTED':
      return { text: `${who} rejected ${subject}`, detail: reason }
    case 'VERIFICATION_TRANSITION_MANUAL_REVIEW':
      return { text: `${who} sent ${subject} for review` }
    case 'VERIFICATION_TRANSITION_FAILED':
      return { text: `Checks failed for ${subject}`, detail: p.lastError }
    case 'VERIFICATION_TRANSITION_PROCESSING':
    case 'VERIFICATION_TRANSITION_OCR_SCANNING':
    case 'VERIFICATION_TRANSITION_BIOMETRIC_MATCH':
    case 'VERIFICATION_TRANSITION_RISK_SCORING':
      return { text: `${sentence(log.action.slice(24))} for ${subject}` }
    case 'VERIFICATION_RETRIED':
      return { text: `${who} ran the checks again for ${subject}` }
    case 'USER_LOGIN':
      return { text: `${who} signed in` }
    case 'MEMBER_ADDED':
      return { text: `${who} added ${p.name} as ${ROLES[p.role]}` }
    case 'ROLE_CHANGED':
      return { text: p.to === 'DISABLED' ? `${who} removed ${p.name}'s access` : `${who} made ${p.name} ${ROLES[p.to]}` }
    default:
      return { text: `${who}: ${sentence(log.action)}` }
  }
}
