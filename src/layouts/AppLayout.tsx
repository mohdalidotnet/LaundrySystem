import { ChevronDown, KeyRound, LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { PickupReminders } from '../components/PickupReminders'
import { BOTTOM_NAV, iconFor } from '../config/navigation'
import { PDF_REPORTS } from '../config/reports'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { initials, titleCase } from '../utils/format'

/** A sub-item's ui_path extends another screen's in the same module, e.g. /reports/orders under /reports. */
const isSubItem = (path: string, siblings: { ui_path: string }[]) => siblings.some((p) => p.ui_path !== path && path.startsWith(`${p.ui_path}/`))

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  if (!user) return null
  return (
    <div className="user-menu" ref={ref}>
      <button className="user-trigger" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar">{initials(user.user_full_name)}</span>
        <span className="meta"><b>{user.user_full_name}</b><span>{titleCase(user.role_code)}</span></span>
        <ChevronDown size={14} className="subtle" />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div style={{ padding: '8px 10px' }}>
            <b>{user.username}</b>
            <div className="cell-sub">{user.email ?? user.role_description}</div>
          </div>
          <hr />
          <button onClick={() => { setOpen(false); navigate('/profile') }}><UserRound size={16} />My profile</button>
          <button onClick={() => { setOpen(false); navigate('/profile?tab=password') }}><KeyRound size={16} />Change password</button>
          <hr />
          <button onClick={async () => { await logout(); navigate('/login') }} style={{ color: 'var(--danger-text)' }}><LogOut size={16} />Sign out</button>
        </div>
      )}
    </div>
  )
}

export function AppLayout() {
  const { menu, user, screens } = useAuth()
  const { theme, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname])

  const report = screens.find((s) => s.ui_path.startsWith('/reports/') && location.pathname === s.ui_path)
  const current = screens.find((s) => location.pathname === s.ui_path) ?? screens.find((s) => location.pathname.startsWith(`${s.ui_path}/`))
  const bottom = BOTTOM_NAV.filter((p) => screens.some((s) => s.ui_path === p)).slice(0, 4)

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="2.5" width="16" height="19" rx="3" /><circle cx="12" cy="13" r="4.5" /><circle cx="8" cy="6" r=".6" fill="currentColor" /></svg></div>
          <div className="brand-text"><strong>FreshFold</strong><span>Laundry suite</span></div>
        </div>
        <nav className="sidebar-nav">
          {menu.map((m) => (
            <div key={m.mod_id} className="nav-group">
              <div className="nav-group-title">{m.mod_name}</div>
              {m.screens.filter((s) => !isSubItem(s.ui_path, m.screens)).map((s) => {
                const Icon = iconFor(s.ui_path)
                // sub-items: screens whose ui_path extends this one (Analytics → reports, heads → entries), each by its own View right
                const noReports = s.ui_path === '/reports' && (user?.role_code === 'CUSTOMER' || user?.role_code === 'DRIVER')
                const children = noReports ? [] : m.screens.filter((c) => c.ui_path.startsWith(`${s.ui_path}/`))
                const link = (
                  <NavLink key={s.screen_id} to={s.ui_path} end={children.length > 0 || s.ui_path === '/reports'} className="nav-link" title={s.screen_name}>
                    <Icon size={18} /><span className="nav-label">{s.ui_path === '/reports' ? 'Analytics' : s.screen_name}</span>
                  </NavLink>
                )
                if (!children.length) return link
                return [link, ...children.map((c) => {
                  const SubIcon = PDF_REPORTS.find((x) => c.ui_path === `/reports/${x.code}`)?.icon ?? iconFor(c.ui_path)
                  return (
                    <NavLink key={c.screen_id} to={c.ui_path} className="nav-link nav-sub" title={c.screen_name}>
                      <SubIcon size={16} /><span className="nav-label">{c.screen_name}</span>
                    </NavLink>
                  )
                })]
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="tenant-chip">
            <span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{initials(user?.tenant_name ?? 'Platform')}</span>
            <span className="tc-text"><b>{user?.tenant_name ?? 'Platform'}</b>{user?.branch_id ? 'Branch user' : 'All branches'}</span>
          </div>
        </div>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-toggle" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <div className="topbar-title">{report?.screen_name ?? current?.screen_name ?? (location.pathname.startsWith('/profile') ? 'My profile' : '')}</div>
          <div className="topbar-spacer" />
          <button className="icon-btn" onClick={toggle} aria-label="Toggle theme" title="Toggle theme">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          <UserMenu />
        </header>
        <PickupReminders />
        <main className="content"><Outlet /></main>
      </div>

      {bottom.length > 1 && (
        <nav className="bottom-nav" aria-label="Quick navigation">
          {bottom.map((p) => {
            const s = screens.find((x) => x.ui_path === p)!
            const Icon = iconFor(p)
            return <NavLink key={p} to={p}><Icon size={20} />{s.screen_name}</NavLink>
          })}
          <a href="#menu" onClick={(e) => { e.preventDefault(); setOpen(true) }}><Menu size={20} />More</a>
        </nav>
      )}
    </div>
  )
}
