import { Bell, Blocks, LayoutGrid, ScrollText } from 'lucide-react'
import { auditConfig, modulesConfig, notificationsConfig, screensConfig } from '../config/resources'
import { useAuth } from '../contexts/AuthContext'
import { TabbedPage } from './TabbedPage'

export default function AdminPage() {
  const { isSuper } = useAuth()
  return <TabbedPage title="Administration" subtitle="Audit trail, notifications and the application menu" tabs={[
    { key: 'audit', label: 'Audit log', icon: <ScrollText size={15} />, config: auditConfig },
    { key: 'notifications', label: 'Notifications', icon: <Bell size={15} />, config: notificationsConfig },
    { key: 'modules', label: 'Modules', icon: <Blocks size={15} />, config: modulesConfig, hidden: !isSuper },
    { key: 'screens', label: 'Screens', icon: <LayoutGrid size={15} />, config: screensConfig, hidden: !isSuper },
  ]} />
}
