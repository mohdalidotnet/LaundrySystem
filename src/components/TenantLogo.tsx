import { ImageUp, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { api } from '../services/api'
import type { ApiError, Row } from '../types'
import { Button } from './ui/Button'
import { Loader } from './ui/Misc'
import { Modal } from './ui/Modal'

const MAX_BYTES = 1024 * 1024

function message(e: unknown, fallback: string) {
  const err = e as ApiError
  const fields = Object.values(err.fieldErrors ?? {}).filter(Boolean)
  return fields.length ? fields.join(' ') : err.message || fallback
}

/** Row action on the Tenants page: the logo printed in every PDF report header. */
export function TenantLogoAction({ row }: { row: Row }) {
  const { rights } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const endpoint = `/tenants/${row.tenant_id}/logo/`

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get(endpoint, { responseType: 'blob', params: { t: Date.now() } })
      setUrl(URL.createObjectURL(res.data as Blob))
    } catch { setUrl(null) } finally { setLoading(false) }
  }
  useEffect(() => { if (open) void load(); else setUrl(null) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  if (!rights('/tenants').can_edit) return null

  const upload = async (file: File) => {
    if (file.size > MAX_BYTES) { toast.error('Logo too large', 'Use an image of 1 MB or less.'); return }
    const fd = new FormData()
    fd.append('file', file)
    setBusy(true)
    try { await api.post(endpoint, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); toast.success('Logo saved', row.tenant_name); await load() }
    catch (e) { toast.error('Could not save the logo', message(e, 'Upload failed')) }
    finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  const remove = async () => {
    setBusy(true)
    try { await api.delete(endpoint); toast.success('Logo removed', 'Reports will use the default logo.'); setUrl(null) }
    catch (e) { toast.error('Could not remove the logo', message(e, 'Delete failed')) }
    finally { setBusy(false) }
  }

  return (
    <>
      <Button size="sm" variant="ghost" iconOnly icon={<ImageUp size={15} />} title="Report logo" onClick={() => setOpen(true)} />
      <Modal open={open} title={`Report logo · ${row.tenant_name}`} onClose={() => setOpen(false)}
        footer={<>
          {url && <Button variant="secondary" icon={<Trash2 size={15} />} loading={busy} onClick={remove}>Remove</Button>}
          <Button icon={<ImageUp size={15} />} loading={busy} onClick={() => input.current?.click()}>{url ? 'Replace' : 'Upload'}</Button>
        </>}>
        <div className="logo-box">
          {loading ? <Loader /> : url ? <img src={url} alt={`${row.tenant_name} logo`} /> : <span className="muted">No logo yet — reports use the default logo.</span>}
        </div>
        <p className="field-help">PNG, JPEG or WEBP up to 1 MB. Printed at the top-left of every PDF report.</p>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f) }} />
      </Modal>
    </>
  )
}
