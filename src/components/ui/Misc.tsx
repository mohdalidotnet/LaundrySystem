import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function EmptyState({ title = 'Nothing here yet', message, icon, action }: { title?: string; message?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon ?? <Inbox size={24} />}</div>
      <h4>{title}</h4>
      {message && <p style={{ margin: '0 0 14px' }}>{message}</p>}
      {action}
    </div>
  )
}

export function StatCard({ label, value, sub, icon, tone = 'tone-brand' }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode; tone?: string }) {
  return (
    <div className="stat fade-in">
      <div className="stat-top"><span className="stat-label">{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

export interface TabDef { key: string; label: string; icon?: ReactNode; hidden?: boolean }
export function Tabs({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.filter((t) => !t.hidden).map((t) => (
        <button key={t.key} role="tab" aria-selected={active === t.key} className={`tab ${active === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  )
}

export function Loader({ label = 'Loading…' }: { label?: string }) {
  return <div className="center-screen" style={{ minHeight: 240 }}><div className="muted" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span className="spinner" />{label}</div></div>
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  return <dl className="kv">{items.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v ?? '—'}</dd></div>)}</dl>
}
