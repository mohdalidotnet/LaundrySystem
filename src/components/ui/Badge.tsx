import { tone } from '../../utils/status'
import { titleCase } from '../../utils/format'

export function Badge({ value, label, className = '', plain }: { value: string | null | undefined; label?: string; className?: string; plain?: boolean }) {
  if (!value) return <span className="subtle">—</span>
  return <span className={`badge ${tone(value)} ${plain ? 'plain' : ''} ${className}`}>{label ?? titleCase(value)}</span>
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <span className={`badge ${active ? 'b-green' : 'b-slate'}`}>{active ? 'Active' : 'Inactive'}</span>
}
