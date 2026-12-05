import { RotateCcw, Save, ShieldCheck } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/Button'
import { EmptyState, Loader, PageHeader } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { rightsApi } from '../services/domain.service'
import type { ApiError, Row } from '../types'

type Flag = 'can_view' | 'can_add' | 'can_edit' | 'can_delete'
const FLAGS: [Flag, string][] = [['can_view', 'View'], ['can_add', 'Add'], ['can_edit', 'Edit'], ['can_delete', 'Delete']]

export default function RoleRightsPage() {
  const { rights, reload: reloadMe, user } = useAuth()
  const toast = useToast()
  const roles = useLookup('roles')
  const [roleId, setRoleId] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [original, setOriginal] = useState('')
  const [saving, setSaving] = useState(false)
  const canEdit = rights('/role-rights').can_edit || rights('/role-rights').can_add

  useEffect(() => { if (!roleId && roles.options.length) setRoleId(String(roles.options.find((o) => o.label !== 'SUPER_ADMIN')?.value ?? roles.options[0].value)) }, [roleId, roles.options])
  useEffect(() => {
    if (!roleId) return
    setRows(null)
    rightsApi.matrix(Number(roleId)).then((d) => { setRows(d.rights as Row[]); setOriginal(JSON.stringify(d.rights)) })
      .catch((e: ApiError) => { toast.error('Could not load rights', e.message); setRows([]) })
  }, [roleId, toast])

  const groups = useMemo(() => {
    const g = new Map<string, Row[]>()
    rows?.forEach((r) => g.set(r.mod_name, [...(g.get(r.mod_name) ?? []), r]))
    return [...g.entries()]
  }, [rows])
  const dirty = rows !== null && JSON.stringify(rows) !== original

  /** Sub-items (e.g. Analytics → each PDF report) follow their parent: no parent View, no sub-item rights. */
  const toggle = (screenId: number, flag: Flag) => setRows((rs) => {
    const byId = new Map(rs!.map((r) => [r.screen_id as number, r]))
    const target = byId.get(screenId)!
    const on = !target[flag]
    const ancestors = new Set<number>()
    for (let p = target.parent_id as number | null; p != null; p = (byId.get(p)?.parent_id as number | null) ?? null) ancestors.add(p)
    const descendants = new Set<number>([screenId])
    let grew = true
    while (grew) { grew = false; rs!.forEach((r) => { if (r.parent_id != null && descendants.has(r.parent_id as number) && !descendants.has(r.screen_id as number)) { descendants.add(r.screen_id as number); grew = true } }) }
    descendants.delete(screenId)
    return rs!.map((r) => {
      const id = r.screen_id as number
      if (id === screenId) {
        const next = { ...r, [flag]: on }
        if (flag === 'can_view' && !on) FLAGS.forEach(([f]) => { next[f] = false })
        if (flag !== 'can_view' && on) next.can_view = true
        return next
      }
      // granting anything on a sub-item makes its parents viewable
      if (on && ancestors.has(id)) return { ...r, can_view: true }
      // removing View from a parent removes every right on its sub-items
      if (!on && flag === 'can_view' && descendants.has(id)) return { ...r, can_view: false, can_add: false, can_edit: false, can_delete: false }
      return r
    })
  })
  const toggleColumn = (flag: Flag, value: boolean) => setRows((rs) => rs!.map((r) => ({ ...r, [flag]: value, ...(value && flag !== 'can_view' ? { can_view: true } : {}), ...(!value && flag === 'can_view' ? { can_add: false, can_edit: false, can_delete: false } : {}) })))

  const save = async () => {
    setSaving(true)
    try {
      const d = await rightsApi.save(Number(roleId), rows!.map((r) => ({ screen_id: r.screen_id, can_view: r.can_view, can_add: r.can_add, can_edit: r.can_edit, can_delete: r.can_delete })))
      setRows(d.rights as Row[]); setOriginal(JSON.stringify(d.rights))
      toast.success('Screen rights saved')
      if (String(user?.role_id) === roleId) await reloadMe()
    } catch (e) { toast.error('Save failed', (e as ApiError).message) } finally { setSaving(false) }
  }

  return (
    <div className="fade-in">
      <PageHeader title="Role screen rights" subtitle="What each role can view, add, edit and delete. Menus follow the View right; sub-items (such as Analytics reports) need their parent's View."
        actions={canEdit && <>
          <Button variant="secondary" icon={<RotateCcw size={15} />} disabled={!dirty} onClick={() => setRows(JSON.parse(original))}>Discard</Button>
          <Button icon={<Save size={15} />} disabled={!dirty} loading={saving} onClick={save}>Save</Button></>} />
      <div className="card">
        <div className="toolbar">
          <select className="select" value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="Role">
            {roles.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {rows === null ? <Loader /> : !rows.length ? <EmptyState icon={<ShieldCheck size={24} />} title="No screens" /> : (
          <div className="table-wrap matrix-wrap">
            <table className="table matrix">
              <thead><tr><th className="sticky">Screen</th>{FLAGS.map(([f, l]) => (
                <th key={f}>{l}{canEdit && <div><input type="checkbox" aria-label={`All ${l}`} checked={rows.every((r) => r[f])} onChange={(e) => toggleColumn(f, e.target.checked)} /></div>}</th>))}</tr></thead>
              <tbody>{groups.map(([mod, list]) => (
                <Fragment key={mod}>
                  <tr className="matrix-group"><td colSpan={5}>{mod}</td></tr>
                  {list.map((r) => (
                    <tr key={r.screen_id} className={r.parent_id != null ? 'matrix-sub' : undefined}>
                      <td className="sticky"><div className="cell-title">{r.parent_id != null && <span className="subtle" aria-hidden>↳ </span>}{r.screen_name}</div><div className="cell-sub mono">{r.ui_path}</div></td>
                      {FLAGS.map(([f]) => <td key={f}><input type="checkbox" disabled={!canEdit} checked={!!r[f]} onChange={() => toggle(r.screen_id, f)} aria-label={`${r.screen_name} ${f}`} /></td>)}
                    </tr>))}
                </Fragment>))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
