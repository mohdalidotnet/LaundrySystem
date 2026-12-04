import { Eye, EyeOff, LockKeyhole, Sparkles, Truck, UserRound, Zap } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { useAuth } from '../contexts/AuthContext'
import type { ApiError } from '../types'

interface Form { username: string; password: string }

export default function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ mode: 'onTouched' })

  if (user) return <Navigate to="/" replace />

  const onSubmit = handleSubmit(async ({ username, password }) => {
    setError(null)
    try {
      await login(username.trim(), password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from !== '/login' ? from : '/', { replace: true })
    } catch (e) {
      setError((e as ApiError).message)
    }
  })

  return (
    <div className="auth">
      <section className="auth-art">
        <span className="bubble" style={{ width: 280, height: 280, right: -80, top: -60 }} />
        <span className="bubble" style={{ width: 160, height: 160, left: 40, bottom: 80, animationDelay: '-3s' }} />
        <span className="bubble" style={{ width: 90, height: 90, right: 120, bottom: 200, animationDelay: '-6s' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
          <div className="brand-mark" style={{ background: 'rgba(255,255,255,.2)' }}><Sparkles size={20} /></div>
          <b style={{ fontSize: 18 }}>FreshFold</b>
        </div>
        <div style={{ position: 'relative' }}>
          <h1>Every garment tracked, from pickup to doorstep.</h1>
          <p>Orders, pickups, deliveries, payments, inventory and accounts across all your branches in one place.</p>
          <div className="auth-feature"><i><Zap size={18} /></i>Counter-fast order entry with live pricing</div>
          <div className="auth-feature"><i><Truck size={18} /></i>Pickup &amp; delivery workflow for drivers</div>
          <div className="auth-feature"><i><LockKeyhole size={18} /></i>Role-based access for every screen</div>
        </div>
        <small style={{ opacity: .7, position: 'relative' }}>© {new Date().getFullYear()} FreshFold Laundry Suite</small>
      </section>

      <section className="auth-form">
        <form className="auth-card fade-in" onSubmit={onSubmit} noValidate>
          <div className="brand-mark" style={{ marginBottom: 18 }}><Sparkles size={20} /></div>
          <h2>Welcome back</h2>
          <p className="muted" style={{ margin: '6px 0 26px' }}>Sign in with your laundry account.</p>
          {error && <div className="form-error">{error}</div>}
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="username">Username</label>
            <div className="input-icon">
              <UserRound size={16} />
              <input id="username" className={`input ${errors.username ? 'invalid' : ''}`} autoComplete="username" autoFocus
                {...register('username', { required: 'Username is required' })} />
            </div>
            {errors.username && <span className="field-error">{errors.username.message}</span>}
          </div>
          <div className="field" style={{ marginBottom: 22 }}>
            <label htmlFor="password">Password</label>
            <div className="input-icon" style={{ position: 'relative' }}>
              <LockKeyhole size={16} />
              <input id="password" type={show ? 'text' : 'password'} className={`input ${errors.password ? 'invalid' : ''}`} autoComplete="current-password"
                style={{ paddingRight: 44 }} {...register('password', { required: 'Password is required' })} />
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 5, top: 5 }}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </div>
            {errors.password && <span className="field-error">{errors.password.message}</span>}
          </div>
          <Button type="submit" variant="gradient" block loading={isSubmitting} style={{ height: 46 }}>Sign in</Button>
          <p className="subtle" style={{ fontSize: 12, marginTop: 18, textAlign: 'center' }}>
            Accounts are locked for a few minutes after repeated failed attempts.
          </p>
        </form>
      </section>
    </div>
  )
}
