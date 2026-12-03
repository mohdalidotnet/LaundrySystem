/** Amount with 2 decimals and thousands separators – no currency code or symbol is shown anywhere. */
export function money(v: number | string | null | undefined, _withCurrency?: boolean) {
  const n = Number(v ?? 0)
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function num(v: number | string | null | undefined, digits = 0) {
  return Number(v ?? 0).toLocaleString(undefined, { maximumFractionDigits: digits })
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Parse an API value: "yyyy-mm-dd" is a calendar date (no timezone shift), anything else an ISO timestamp. */
function parse(v: string) {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : v)
}

/** Every date in the app is shown as dd/mm/yyyy. */
export function date(v: string | null | undefined) {
  if (!v) return '—'
  const d = parse(v)
  return Number.isNaN(d.getTime()) ? v : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** dd/mm/yyyy HH:mm (24-hour). */
export function dateTime(v: string | null | undefined) {
  if (!v) return '—'
  const d = parse(v)
  return Number.isNaN(d.getTime()) ? v : `${date(v)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** dd/mm – short label for chart axes. */
export const dayMonth = (v: string | null | undefined) => (v ? date(v).slice(0, 5) : '')

/** yyyy-mm-dd (API format) → dd/mm/yyyy, '' when empty. */
export const isoToDmy = (iso: string | null | undefined) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '')

/** dd/mm/yyyy → yyyy-mm-dd, or null when it is not a real calendar date. */
export function dmyToIso(text: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim())
  if (!m) return null
  const [dd, mm, yyyy] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(yyyy, mm - 1, dd)
  if (d.getFullYear() !== yyyy || d.getMonth() !== mm - 1 || d.getDate() !== dd) return null
  return `${yyyy}-${pad(mm)}-${pad(dd)}`
}

export const time = (v: string | null | undefined) => (v ? v.slice(0, 5) : '—')
export const titleCase = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
export const today = () => new Date().toLocaleDateString('en-CA')
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
