import { KeyRound, Save, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { KV, PageHeader, Tabs } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { authService } from '../services/auth.service'
import type { ApiError } from '../types'
import { initials } from '../utils/format'

function ProfileForm() {
  const { user, reload } = useAuth()
  const toast = useToast()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isDirty } } = useForm({
    defaultValues: { user_full_name: user?.user_full_name ?? '', email: user?.email ?? '', mobile: user?.mobile ?? '', address: user?.address ?? '' },
  })
  const submit = handleSubmit(async (v) => {
    try { await authService.updateProfile({ ...v, email: v.email || null, mobile: v.mobile || null, address: v.address || null }); await reload(); toast.success('Profile updated') }
    catch (e) { const err = e as ApiError; Object.entries(err.fieldErrors).forEach(([k, m]) => setError(k as 'email', { message: m })); toast.error('Could not save', err.message) }
  })
  return (
    <form className="card card-pad" onSubmit={submit}>
      <div className="form-grid">
        <div className="field"><label>Full name<span className="req">*</span></label><input className={`input ${errors.user_full_name ? 'invalid' : ''}`} {...register('user_full_name', { required: 'Required' })} />{errors.user_full_name && <span className="field-error">{errors.user_full_name.message}</span>}</div>
        <div className="field"><label>Email</label><input type="email" className={`input ${errors.email ? 'invalid' : ''}`} {...register('email', { pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email' } })} />{errors.email && <span className="field-error">{errors.email.message}</span>}</div>
        <div className="field"><label>Mobile</label><input type="tel" className="input" {...register('mobile')} /></div>
        <div className="field full"><label>Address</label><textarea className="textarea" {...register('address')} /></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}><Button type="submit" icon={<Save size={15} />} loading={isSubmitting} disabled={!isDirty}>Save changes</Button></div>
    </form>
  )
}

function PasswordForm() {
  const toast = useToast()
  const { register, handleSubmit, reset, watch, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { current: '', next: '', confirm: '' } })
  const submit = handleSubmit(async (v) => {
    try { await authService.changePassword(v.current, v.next); reset(); toast.success('Password changed', 'Other devices have been signed out') }
    catch (e) {
      const err = e as ApiError
      if (err.fieldErrors.current_password) setError('current', { message: err.fieldErrors.current_password })
      if (err.fieldErrors.new_password) setError('next', { message: err.fieldErrors.new_password })
      toast.error('Could not change password', err.message)
    }
  })
  return (
    <form className="card card-pad" onSubmit={submit} style={{ maxWidth: 520 }}>
      <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
        <div className="field"><label>Current password</label><input type="password" autoComplete="current-password" className="input" {...register('current', { required: 'Required' })} />{errors.current && <span className="field-error">{errors.current.message}</span>}</div>
        <div className="field"><label>New password</label><input type="password" autoComplete="new-password" className="input" {...register('next', { required: 'Required', minLength: { value: 8, message: 'At least 8 characters' }, validate: (p) => (/\d/.test(p) && /[a-z]/i.test(p)) || 'Use letters and numbers' })} />{errors.next && <span className="field-error">{errors.next.message}</span>}</div>
        <div className="field"><label>Confirm new password</label><input type="password" autoComplete="new-password" className="input" {...register('confirm', { validate: (c) => c === watch('next') || 'Passwords do not match' })} />{errors.confirm && <span className="field-error">{errors.confirm.message}</span>}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}><Button type="submit" icon={<KeyRound size={15} />} loading={isSubmitting}>Change password</Button></div>
    </form>
  )
}

export default function ProfilePage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'password' ? 'password' : 'profile'
  if (!user) return null
  return (
    <div className="fade-in">
      <PageHeader title="My account" />
      <div className="card card-pad" style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 18, flexWrap: 'wrap' }}>
        <span className="avatar" style={{ width: 56, height: 56, fontSize: 18 }}>{initials(user.user_full_name || user.username)}</span>
        <div style={{ flex: 1, minWidth: 200 }}><div style={{ fontSize: 18, fontWeight: 800 }}>{user.user_full_name}</div><div className="cell-sub">@{user.username} · {user.role_description}</div></div>
        <KV items={[['Tenant', user.tenant_name ?? 'Platform'], ['Branch', user.branch_id ? `#${user.branch_id}` : 'All branches']]} />
      </div>
      <Tabs active={tab} onChange={(k) => setParams(k === 'profile' ? {} : { tab: k })} tabs={[
        { key: 'profile', label: 'Profile', icon: <UserRound size={15} /> }, { key: 'password', label: 'Password', icon: <KeyRound size={15} /> }]} />
      {tab === 'profile' ? <ProfileForm /> : <PasswordForm />}
    </div>
  )
}
