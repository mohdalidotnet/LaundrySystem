import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { resource } from '../../services/crud.service'
import { invalidateLookups } from '../../services/lookups.service'
import { today } from '../../utils/format'
import type { ApiError, Row } from '../../types'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { FormField } from './FormFields'
import type { FieldDef, ResourceConfig } from './types'

interface Props {
  config: ResourceConfig
  fields: FieldDef[]
  row: Row | null
  open: boolean
  onClose: () => void
  onSaved: (row: Row) => void
  /** starting values for a new record (e.g. text typed in a search box) */
  initial?: Row
}

const NUMERIC = new Set(['number', 'decimal'])

function initialValues(fields: FieldDef[], row: Row | null, initial?: Row): Row {
  const values: Row = {}
  for (const f of fields) {
    // new records: every date field starts at today's date
    const v = row ? row[f.name] : (initial?.[f.name] ?? f.defaultValue ?? (f.type === 'date' ? today() : undefined))
    if (f.type === 'switch') values[f.name] = row ? !!v : (f.defaultValue ?? true)
    else values[f.name] = v === null || v === undefined ? '' : String(v)
  }
  return values
}

/** Converts form strings to API values: '' -> null, numbers parsed, uppercase applied. */
function toPayload(fields: FieldDef[], values: Row, mode: 'create' | 'edit'): Row {
  const out: Row = {}
  for (const f of fields) {
    if ((mode === 'edit' && (f.createOnly || f.readOnlyOnEdit)) || (mode === 'create' && f.editOnly)) continue
    let v = values[f.name]
    if (f.type === 'switch') { out[f.name] = !!v; continue }
    if (typeof v === 'string') v = v.trim()
    if (v === '' || v === undefined) {
      if (f.type === 'password') continue
      out[f.name] = null
      continue
    }
    if (NUMERIC.has(f.type ?? '') || ((f.type === 'select' || f.type === 'customer') && /^\d+$/.test(String(v)) && f.name.endsWith('_id'))) v = Number(v)
    if (f.uppercase && typeof v === 'string') v = v.toUpperCase()
    out[f.name] = v
  }
  return out
}

export function ResourceForm({ config, fields, row, open, onClose, onSaved, initial }: Props) {
  const mode = row ? 'edit' : 'create'
  const visible = useMemo(() => fields.filter((f) => !(mode === 'edit' && f.createOnly) && !(mode === 'create' && f.editOnly)), [fields, mode])
  const { register, handleSubmit, control, setValue, setError, formState: { errors, isSubmitting } } = useForm<Row>({
    defaultValues: initialValues(fields, row, initial), mode: 'onTouched',
  })
  const [formError, setFormError] = useState<string | null>(null)
  const api = resource(config.endpoint)

  const submit = handleSubmit(async (values) => {
    setFormError(null)
    let payload = toPayload(visible, values, mode)
    if (config.toPayload) payload = config.toPayload(payload, mode)
    try {
      const saved = row ? await api.update(row[config.idKey], payload) : await api.create(payload)
      invalidateLookups()
      onSaved(saved as Row)
    } catch (e) {
      const err = e as ApiError
      let mapped = false
      for (const [k, msg] of Object.entries(err.fieldErrors ?? {})) {
        if (visible.some((f) => f.name === k)) { setError(k, { type: 'server', message: msg }); mapped = true }
      }
      if (!mapped || err.fieldErrors?.non_field_errors) setFormError(err.message)
    }
  })

  return (
    <Modal open={open} onClose={onClose} variant="drawer" title={`${row ? 'Edit' : 'New'} ${config.singular.toLowerCase()}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={isSubmitting} onClick={submit}>{row ? 'Save changes' : `Create ${config.singular.toLowerCase()}`}</Button>
      </>}>
      <form onSubmit={(e) => { e.stopPropagation(); void submit(e) }} noValidate>
        {formError && <div className="form-error">{formError}</div>}
        <div className="form-grid">
          {visible.map((f) => (
            <FormField key={f.name} field={f} register={register} control={control} setValue={setValue} errors={errors} mode={mode} row={row} />
          ))}
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
