import { KeyRound, LockOpen } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import type { ApiError, Option, Row } from '../types'
import { dateTime, initials } from '../utils/format'

const STATUS = ['ACTIVE', 'INACTIVE', 'LOCKED'].map((v) => ({ value: v, label: v }))

function UserActions({ row, reload }: { row: Row; reload: () => void }) {
  const toast = useToast()
  const { rights, user } = useAuth()
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  if (!rights('/users').can_edit || row.user_id === user?.user_id) return null
  const setPassword = async () => {
    setBusy(true)
    try { await http.post(`/users/${row.user_id}/set-password/`, { password: pw }); toast.success('Password reset', row.username); setOpen(false); setPw('') }
    catch (e) { toast.error('Could not reset password', (e as ApiError).message) } finally { setBusy(false) }
  }
  const unlock = async () => {
    try { await http.post(`/users/${row.user_id}/unlock/`); toast.success('Account unlocked', row.username); reload() }
    catch (e) { toast.error('Could not unlock', (e as ApiError).message) }
  }
  return (
    <>
      {(row.is_locked || row.status === 'LOCKED') && <Button size="sm" variant="ghost" iconOnly icon={<LockOpen size={15} />} title="Unlock" onClick={unlock} />}
      <Button size="sm" variant="ghost" iconOnly icon={<KeyRound size={15} />} title="Reset password" onClick={() => setOpen(true)} />
      <Modal open={open} title={`Reset password · ${row.username}`} onClose={() => setOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={pw.length < 8} onClick={setPassword}>Set password</Button></>}>
        <div className="field"><label>New password</label><input type="password" className="input" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <span className="field-help">At least 8 characters. Signs the user out of all devices.</span></div>
      </Modal>
    </>
  )
}

export default function UsersPage() {
  const { isSuper, isTenantWide } = useAuth()
  const [roles, setRoles] = useState<Option[]>([])
  const branches = useLookup(isTenantWide ? 'branches' : undefined)
  useEffect(() => {
    http.get<Row[]>('/users/assignable-roles/').then((r) => setRoles(r.map((x) => ({ value: x.role_id, label: x.role_description || x.role_code })))).catch(() => setRoles([]))
  }, [])

  const config = useMemo<ResourceConfig>(() => ({
    title: 'Users', singular: 'User', subtitle: 'People who can sign in, their role and branch', endpoint: 'users', idKey: 'user_id',
    screen: '/users', defaultOrdering: 'username', label: (r) => r.username, searchPlaceholder: 'Username, name, mobile…',
    filters: [{ name: 'role_id', label: 'Roles', options: roles }, { name: 'status', label: 'Statuses', options: STATUS },
      ...(isSuper ? [{ name: 'tenant_id', label: 'Tenants', lookup: 'tenants' }] : [])],
    columns: [
      { key: 'username', header: 'User', primary: true, sortKey: 'username', render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="avatar sm">{initials(r.user_full_name || r.username)}</span>
          <div><div className="cell-title">{r.user_full_name}</div><div className="cell-sub">@{r.username}</div></div></div>) },
      { key: 'role_code', header: 'Role', render: (r) => <Badge value={r.role_code} label={r.role_description} /> },
      { key: 'tenant_name', header: 'Tenant', hideOnMobile: true, render: (r) => r.tenant_name ?? 'Platform' },
      { key: 'inst_name', header: 'Branch', hideOnMobile: true },
      { key: 'mobile', header: 'Mobile', hideOnMobile: true },
      { key: 'status', header: 'Status', render: (r) => <Badge value={r.is_locked ? 'LOCKED' : r.status} /> },
    ],
    fields: [
      { name: 'username', label: 'Username', required: true, readOnlyOnEdit: true, pattern: { value: /^[A-Za-z0-9_.@-]{3,}$/, message: 'Letters, digits, _ . @ - (min 3)' } },
      { name: 'user_full_name', label: 'Full name', required: true },
      { name: 'password', label: 'Password', type: 'password', required: true, createOnly: true, minLength: 8, help: 'At least 8 characters' },
      { name: 'role_id', label: 'Role', type: 'select', options: roles, required: true },
      ...(isSuper ? [{ name: 'tenant_id', label: 'Tenant', type: 'select' as const, lookup: 'tenants', help: 'Leave empty only for platform super admins' }] : []),
      ...(isTenantWide ? [{ name: 'inst_id', label: 'Branch', type: 'select' as const, options: [{ value: 0, label: 'All branches' }, ...branches.options], defaultValue: '0' }] : []),
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'mobile', label: 'Mobile', type: 'tel' },
      { name: 'customer_id', label: 'Linked customer', type: 'select', lookup: 'customers', help: 'Only for the Customer role' },
      { name: 'driver_id', label: 'Linked driver', type: 'select', lookup: 'drivers', help: 'Only for the Driver role' },
      { name: 'status', label: 'Status', type: 'select', options: STATUS, defaultValue: 'ACTIVE', editOnly: true },
      { name: 'address', label: 'Address', type: 'textarea' },
      { name: 'active', label: 'Active', type: 'switch', defaultValue: true },
    ],
    detail: (r) => [['Username', r.username], ['Name', r.user_full_name], ['Role', r.role_description], ['Tenant', r.tenant_name ?? 'Platform'],
      ['Branch', r.inst_name], ['Email', r.email], ['Mobile', r.mobile], ['Customer', r.customer_name], ['Driver', r.driver_name],
      ['Status', <Badge value={r.is_locked ? 'LOCKED' : r.status} />], ['Failed attempts', r.failed_attempts], ['Created', dateTime(r.created_at)]],
    rowActions: (row, reload) => <UserActions row={row} reload={reload} />,
  }), [roles, branches.options, isSuper, isTenantWide])

  return <CrudPage config={config} />
}
