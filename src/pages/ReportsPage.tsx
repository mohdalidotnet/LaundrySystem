import { BarChart3, Download, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { EmptyState, Loader, PageHeader, StatCard } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { dashboardApi } from '../services/domain.service'
import type { ApiError, Row } from '../types'
import { dayMonth, money, num, titleCase, today } from '../utils/format'
import { ArrowDownCircle, ArrowUpCircle, ClipboardList, Coins, Truck, Wallet } from 'lucide-react'


function MiniTable({ title, rows, cols }: { title: string; rows: Row[]; cols: [string, string, ((r: Row) => string)?][] }) {
  return (
    <div className="card">
      <div className="card-head"><h3>{title}</h3></div>
      {!rows.length ? <EmptyState title="No data" /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr>{cols.map(([k, h], i) => <th key={k} className={i ? 'right' : ''}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, idx) => <tr key={idx}>{cols.map(([k, , f], i) => <td key={k} className={i ? 'right mono' : ''}>{f ? f(r) : (r[k] ?? '—')}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </div>
  )
}

function toCsv(data: Row) {
  const lines = ['date,orders,billed,collected,expenses', ...(data.daily as Row[]).map((d) => [d.date, d.orders, d.billed, d.collected, d.expenses].join(','))]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = `report_${data.date_from}_${data.date_to}.csv`; a.click()
  URL.revokeObjectURL(a.href)
}

export default function ReportsPage() {
  const { isSuper, isTenantWide } = useAuth()
  const toast = useToast()
  const [from, setFrom] = useState(today())
  const [to, setTo] = useState(today())
  const [tenantId, setTenantId] = useState('')
  const [instId, setInstId] = useState('')
  const [data, setData] = useState<Row | null>(null)
  const [loading, setLoading] = useState(false)
  const tenants = useLookup(isSuper ? 'tenants' : undefined)
  const branches = useLookup(isTenantWide ? 'branches' : undefined, isSuper ? { tenant_id: tenantId || undefined } : {})

  useEffect(() => {
    if (from > to) return
    setLoading(true)
    dashboardApi.report({ date_from: from, date_to: to, tenant_id: tenantId || undefined, inst_id: instId || undefined })
      .then(setData).catch((e: ApiError) => toast.error('Could not load report', e.message)).finally(() => setLoading(false))
  }, [from, to, tenantId, instId, toast])

  const t = (data?.totals ?? {}) as Row
  return (
    <div className="fade-in">
      <PageHeader title="Reports" subtitle="Sales, collections and cash for any period"
        actions={data && <><Button variant="secondary" icon={<Download size={15} />} onClick={() => toCsv(data)}>CSV</Button>
          <Button variant="secondary" icon={<Printer size={15} />} onClick={() => window.print()}>Print</Button></>} />
      <div className="card no-print" style={{ marginBottom: 18 }}>
        <div className="toolbar">
          <div className="field"><label>From</label><DateInput value={from} max={to} onChange={setFrom} /></div>
          <div className="field"><label>To</label><DateInput value={to} min={from} onChange={setTo} /></div>
          {isSuper && <div className="field"><label>Tenant</label><select className="select" value={tenantId} onChange={(e) => { setTenantId(e.target.value); setInstId('') }}>
            <option value="">All tenants</option>{tenants.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>}
          {isTenantWide && <div className="field"><label>Branch</label><select className="select" value={instId} onChange={(e) => setInstId(e.target.value)}>
            <option value="">All branches</option>{branches.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>}
        </div>
      </div>
      {loading && !data ? <Loader /> : !data ? <EmptyState icon={<BarChart3 size={24} />} title="No report" /> : (
        <>
          <div className="grid grid-3 kpis" style={{ marginBottom: 18 }}>
            <StatCard label="Orders" value={num(t.orders)} sub={`Billed ${money(t.billed)}`} icon={<ClipboardList size={20} />} />
            <StatCard label="Collected" value={money(t.collected)} sub={`Outstanding ${money(t.outstanding)}`} icon={<Coins size={20} />} tone="tone-green" />
            <StatCard label="Other receipts" value={money(t.other_receipts)} icon={<ArrowDownCircle size={20} />} tone="tone-cyan" />
            <StatCard label="Expenses + payments" value={money(Number(t.expenses) + Number(t.payments))} sub={`Exp ${money(t.expenses)} · Pay ${money(t.payments)}`} icon={<ArrowUpCircle size={20} />} tone="tone-red" />
            <StatCard label="Net cash" value={money(t.net_cash)} icon={<Wallet size={20} />} tone="tone-violet" />
            <StatCard label="Delivered" value={num(t.deliveries)} sub={`Tax ${money(t.tax)}`} icon={<Truck size={20} />} tone="tone-amber" />
          </div>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-head"><h3>Daily trend</h3></div>
            <div style={{ height: 300, padding: '0 8px 16px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.daily as Row[]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => dayMonth(d)} fontSize={12} stroke="var(--text-3)" />
                  <YAxis fontSize={12} stroke="var(--text-3)" width={60} />
                  <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-elev)' }} />
                  <Legend />
                  <Bar dataKey="billed" name="Billed" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="collected" name="Collected" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="report-grid">
            <MiniTable title="Orders by status" rows={data.by_status as Row[]} cols={[['status', 'Status', (r) => titleCase(r.status)], ['n', 'Orders'], ['amount', 'Amount', (r) => money(r.amount)]]} />
            <MiniTable title="Collections by mode" rows={data.by_tran_type as Row[]} cols={[['tran_type', 'Mode'], ['n', 'Receipts'], ['amount', 'Amount', (r) => money(r.amount)]]} />
            <MiniTable title="Top items" rows={data.top_items as Row[]} cols={[['item_name', 'Item'], ['qty', 'Qty'], ['amount', 'Amount', (r) => money(r.amount)]]} />
            <MiniTable title="Top services" rows={data.top_services as Row[]} cols={[['service_name', 'Service'], ['qty', 'Qty'], ['amount', 'Amount', (r) => money(r.amount)]]} />
            <MiniTable title="Top customers" rows={data.top_customers as Row[]} cols={[['customer__customer_name', 'Customer'], ['n', 'Orders'], ['amount', 'Billed', (r) => money(r.amount)], ['balance', 'Due', (r) => money(r.balance)]]} />
            <MiniTable title="By branch" rows={data.by_branch as Row[]} cols={[['inst__inst_name', 'Branch'], ['n', 'Orders'], ['amount', 'Billed', (r) => money(r.amount)], ['balance', 'Due', (r) => money(r.balance)]]} />
            <MiniTable title="Expenses by head" rows={data.expenses_by_head as Row[]} cols={[['expense_head__expense_desc', 'Head'], ['amount', 'Amount', (r) => money(r.amount)]]} />
          </div>
        </>
      )}
    </div>
  )
}
