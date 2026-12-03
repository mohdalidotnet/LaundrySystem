import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { PageHeader, Tabs } from '../components/ui/Misc'

export interface TabSpec { key: string; label: string; icon?: ReactNode; config?: ResourceConfig; render?: () => ReactNode; hidden?: boolean; /** remounts the grid when it changes (e.g. a page-level filter) */ instanceKey?: string }

/** A page made of tabs, each a CRUD grid or a custom panel; the active tab lives in ?tab= so it survives reloads. */
export function TabbedPage({ title, subtitle, tabs, actions }: { title: string; subtitle?: string; tabs: TabSpec[]; actions?: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const visible = tabs.filter((t) => !t.hidden)
  const active = visible.find((t) => t.key === params.get('tab')) ?? visible[0]
  return (
    <div className="fade-in">
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      <Tabs active={active?.key ?? ''} onChange={(k) => { const next = new URLSearchParams(params); next.set('tab', k); setParams(next) }} tabs={visible} />
      {active && (active.render ? active.render() : active.config && <CrudPage key={`${active.key}:${active.instanceKey ?? ''}`} config={active.config} embedded />)}
    </div>
  )
}
