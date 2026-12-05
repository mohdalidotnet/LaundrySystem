import { Download, ExternalLink, FileText, Printer, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { CustomerPicker } from '../components/CustomerPicker'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { EmptyState, Loader, PageHeader } from '../components/ui/Misc'
import { PDF_REPORTS } from '../config/reports'
import { useAuth } from '../contexts/AuthContext'
import { useLookup } from '../hooks/useLookup'
import { useIsMobile } from '../hooks/useMediaQuery'
import { api, http } from '../services/api'
import type { ApiError, Option } from '../types'
import { titleCase } from '../utils/format'

interface CatalogLookup { param: string; lookup: string; label: string; required: boolean }
interface CatalogReport { code: string; title: string; description: string; uses_dates: boolean; status_options: string[]; extra: string[]; lookups?: CatalogLookup[] }
interface Catalog { reports: CatalogReport[]; choices: Record<string, string[]>; max_days: number }

const iso = (d: Date) => d.toLocaleDateString('en-CA')
function preset(key: string): [string, string] {
  const now = new Date()
  const y = now.getFullYear(), m = now.getMonth()
  switch (key) {
    case 'yesterday': { const d = new Date(now); d.setDate(d.getDate() - 1); return [iso(d), iso(d)] }
    case 'week': { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [iso(d), iso(now)] }
    case 'month': return [iso(new Date(y, m, 1)), iso(now)]
    case 'last-month': return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))]
    default: return [iso(now), iso(now)]
  }
}
const PRESETS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['last-month', 'Last month']] as const
const EXTRA_LABEL: Record<string, string> = { tran_type: 'Payment mode', payment_status: 'Payment status' }
const optionLabel = (v: string) => (/^(UPI|ATM|POS)$/.test(v) ? v : titleCase(v))

/** Field errors first (they say what to fix), else the general message. */
function errorText(e: unknown): string {
  const err = e as ApiError
  const fields = Object.values(err.fieldErrors ?? {}).filter(Boolean)
  return fields.length ? fields.join(' ') : err.message || 'The report could not be generated.'
}

/** A report's pick-list parameter (supplier, customer, account head); customers are searched, not listed. */
function LookupField({ spec, value, onChange, tenantId, isSuper }: {
  spec: CatalogLookup; value: string; onChange: (v: string) => void; tenantId: string; isSuper: boolean
}) {
  const ready = !isSuper || !!tenantId
  const list = useLookup(spec.lookup !== 'customers' && ready ? spec.lookup : undefined, isSuper ? { tenant_id: tenantId } : {})
  const [picked, setPicked] = useState<Option | null>(null)
  const id = `rl-${spec.param}`
  if (spec.lookup === 'customers') {
    return (
      <div className="field"><label htmlFor={id}>{spec.label}{spec.required && ' *'}</label>
        <CustomerPicker value={picked} allowAdd={false} tenantId={tenantId ? Number(tenantId) : undefined}
          onChange={(o) => { setPicked(o); onChange(o ? String(o.value) : '') }} /></div>
    )
  }
  return (
    <div className="field"><label htmlFor={id}>{spec.label}{spec.required && ' *'}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{spec.required ? `Choose ${spec.label.toLowerCase()}…` : `All ${spec.label.toLowerCase()}s`}</option>
        {list.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select></div>
  )
}

/** Remount per report so parameters from one report never leak into another. */
export default function ReportViewerPage() {
  const { code = '' } = useParams()
  return <ReportViewer key={code} code={code} />
}

function ReportViewer({ code }: { code: string }) {
  const link = PDF_REPORTS.find((r) => r.code === code)
  const { isSuper, isTenantWide, user } = useAuth()
  const isMobile = useIsMobile()
  const [sp, setSp] = useSearchParams()
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [catalogError, setCatalogError] = useState('')

  const [defFrom, defTo] = preset('today')
  const get = (k: string, d = '') => sp.get(k) ?? d
  const [form, setForm] = useState(() => ({
    date_from: get('date_from', defFrom), date_to: get('date_to', defTo), tenant_id: get('tenant_id'), inst_id: get('inst_id'),
    status: get('status'), tran_type: get('tran_type'), payment_status: get('payment_status'),
  }))
  const [picks, setPicks] = useState<Record<string, string>>(() => ({ supplier_id: get('supplier_id'), head_id: get('head_id'), customer_id: '' }))
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const tenants = useLookup(isSuper ? 'tenants' : undefined)
  const branches = useLookup(isTenantWide && (!isSuper || form.tenant_id) ? 'branches' : undefined, isSuper ? { tenant_id: form.tenant_id } : {})

  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState('report.pdf')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    http.get<Catalog>('/reports/catalog/').then(setCatalog).catch(() => setCatalogError('Could not load the report list.'))
  }, [])
  useEffect(() => { if (isSuper && !form.tenant_id && tenants.options[0]) set({ tenant_id: String(tenants.options[0].value) }) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSuper, form.tenant_id, tenants.options])
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl) }, [pdfUrl])

  const def = useMemo(() => catalog?.reports.find((r) => r.code === code), [catalog, code])
  const params = useMemo(() => {
    const p: Record<string, string> = {}
    if (def?.uses_dates) { p.date_from = form.date_from; p.date_to = form.date_to }
    if (isSuper && form.tenant_id) p.tenant_id = form.tenant_id
    if (isTenantWide && form.inst_id) p.inst_id = form.inst_id
    if (form.status) p.status = form.status
    for (const x of def?.extra ?? []) if (form[x as keyof typeof form]) p[x] = form[x as keyof typeof form]
    for (const l of def?.lookups ?? []) if (picks[l.param]) p[l.param] = picks[l.param]
    return p
  }, [def, form, picks, isSuper, isTenantWide])

  const generate = useCallback(async () => {
    if (def?.uses_dates && (!form.date_from || !form.date_to)) { setError('Choose both dates.'); return }
    if (def?.uses_dates && form.date_from > form.date_to) { setError("'To' date must be on or after the 'From' date."); return }
    const missing = def?.lookups?.find((l) => l.required && !picks[l.param])
    if (missing) { setError(`Choose a ${missing.label.toLowerCase()}.`); return }
    setLoading(true); setError('')
    try {
      const res = await api.get(`/reports/${code}/pdf/`, { params, responseType: 'blob' })
      const blob = new Blob([res.data as BlobPart], { type: 'application/pdf' })
      const cd = String(res.headers['content-disposition'] ?? '')
      setFileName(/filename="([^"]+)"/.exec(cd)?.[1] ?? `${code}.pdf`)
      setPdfUrl(URL.createObjectURL(blob))
      setSp(params, { replace: true })
    } catch (e) {
      setPdfUrl(null)
      setError(errorText(e))
    } finally { setLoading(false) }
  }, [code, def, form.date_from, form.date_to, picks, params, setSp])

  const download = () => {
    if (!pdfUrl) return
    const a = document.createElement('a')
    a.href = pdfUrl; a.download = fileName
    document.body.appendChild(a); a.click(); a.remove()
  }
  const print = () => {
    const w = frame.current?.contentWindow
    if (w) { w.focus(); w.print() } else if (pdfUrl) window.open(pdfUrl, '_blank')
  }

  if (!link) return <Navigate to="/reports" replace />
  if (user?.role_code === 'CUSTOMER' || user?.role_code === 'DRIVER') return <EmptyState title="Reports are not available for your role" />

  const chosenPreset = PRESETS.find(([k]) => { const [f, t] = preset(k); return f === form.date_from && t === form.date_to })?.[0]

  return (
    <div className="fade-in">
      <PageHeader title={link.title} subtitle={def?.description ?? 'PDF report'} />
      {catalogError && <div className="card" style={{ padding: 16, marginBottom: 16, color: 'var(--danger-text)' }}>{catalogError}</div>}
      {!catalog && !catalogError ? <Loader /> : (
        <div className="report-layout">
          <form className="card report-params" onSubmit={(e) => { e.preventDefault(); void generate() }}>
            {def?.uses_dates !== false && <>
              <div className="field report-period">
                <label>Period</label>
                <div className="report-presets">
                  {PRESETS.map(([k, l]) => (
                    <button type="button" key={k} className={chosenPreset === k ? 'on' : ''} onClick={() => { const [f, t] = preset(k); set({ date_from: f, date_to: t }) }}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="report-dates">
                <div className="field"><label htmlFor="rf">From</label>
                  <DateInput id="rf" value={form.date_from} max={form.date_to || undefined} onChange={(v) => set({ date_from: v })} /></div>
                <div className="field"><label htmlFor="rt">To</label>
                  <DateInput id="rt" value={form.date_to} min={form.date_from || undefined} onChange={(v) => set({ date_to: v })} /></div>
              </div>
            </>}
            {isSuper && (
              <div className="field"><label htmlFor="rtn">Tenant</label>
                <select id="rtn" className="select" value={form.tenant_id} onChange={(e) => { set({ tenant_id: e.target.value, inst_id: '' }); setPicks({}) }}>
                  {!tenants.options.length && <option value="">{tenants.loading ? 'Loading…' : 'No tenants'}</option>}
                  {tenants.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select></div>
            )}
            {isTenantWide && (
              <div className="field"><label htmlFor="rbr">Branch</label>
                <select id="rbr" className="select" value={form.inst_id} onChange={(e) => set({ inst_id: e.target.value })}>
                  <option value="">All branches</option>
                  {branches.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select></div>
            )}
            {!!def?.status_options.length && (
              <div className="field"><label htmlFor="rst">Status</label>
                <select id="rst" className="select" value={form.status} onChange={(e) => set({ status: e.target.value })}>
                  <option value="">{code === 'order-status' ? 'All open statuses' : 'All statuses'}</option>
                  {def.status_options.map((s) => <option key={s} value={s}>{optionLabel(s)}</option>)}
                </select></div>
            )}
            {def?.extra.map((x) => (
              <div className="field" key={x}><label htmlFor={`rx-${x}`}>{EXTRA_LABEL[x] ?? titleCase(x)}</label>
                <select id={`rx-${x}`} className="select" value={form[x as keyof typeof form]} onChange={(e) => set({ [x]: e.target.value })}>
                  <option value="">All</option>
                  {(catalog?.choices[x] ?? []).map((s) => <option key={s} value={s}>{optionLabel(s)}</option>)}
                </select></div>
            ))}
            {def?.lookups?.map((l) => (
              <LookupField key={`${l.param}:${form.tenant_id}`} spec={l} value={picks[l.param] ?? ''} tenantId={form.tenant_id} isSuper={isSuper}
                onChange={(v) => setPicks((p) => ({ ...p, [l.param]: v }))} />
            ))}
            <Button type="submit" className="report-generate" loading={loading} icon={<FileText size={15} />}>{pdfUrl ? 'Regenerate PDF' : 'Generate PDF'}</Button>
            {error && <div className="field-error report-error" role="alert">{error}</div>}
          </form>

          <div className="card report-preview">
            {pdfUrl && (
              <div className="report-preview-bar">
                <span className="grow">{fileName}</span>
                <Button size="sm" variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={() => void generate()}>Refresh</Button>
                {!isMobile && <Button size="sm" variant="secondary" icon={<Printer size={14} />} onClick={print}>Print</Button>}
                <Button size="sm" variant="secondary" icon={<ExternalLink size={14} />} onClick={() => window.open(pdfUrl, '_blank')}>Open</Button>
                <Button size="sm" icon={<Download size={14} />} onClick={download}>Download</Button>
              </div>
            )}
            {loading && !pdfUrl ? <div className="empty-pad"><Loader label="Preparing the PDF…" /></div>
              : !pdfUrl ? <div className="empty-pad"><EmptyState icon={<FileText size={24} />} title="No report yet" message="Choose the parameters and press Generate PDF." /></div>
              : isMobile ? <div className="empty-pad"><EmptyState icon={<FileText size={24} />} title="Your PDF is ready" message="Use Open or Download to view it." /></div>
              : <iframe ref={frame} src={`${pdfUrl}#view=FitH&zoom=page-width`} title={link.title} />}
          </div>
        </div>
      )}
    </div>
  )
}
