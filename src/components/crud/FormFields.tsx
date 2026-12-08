import { useEffect, useState } from 'react'
import { Controller, useWatch, type Control, type FieldErrors, type UseFormRegister, type UseFormSetValue } from 'react-hook-form'
import { useLookup } from '../../hooks/useLookup'
import { http } from '../../services/api'
import type { Option, Row } from '../../types'
import { CustomerPicker } from '../CustomerPicker'
import { IconInput } from '../ItemIcon'
import { DateInput } from '../ui/DateInput'
import type { FieldDef } from './types'

interface Props {
  field: FieldDef
  register: UseFormRegister<Row>
  control: Control<Row>
  setValue: UseFormSetValue<Row>
  errors: FieldErrors<Row>
  mode: 'create' | 'edit'
  /** record being edited (null when creating) */
  row?: Row | null
}

function rules(f: FieldDef) {
  const label = f.label
  return {
    required: f.required && f.type !== 'switch' ? `${label} is required` : false,
    minLength: f.minLength ? { value: f.minLength, message: `${label} must be at least ${f.minLength} characters` } : undefined,
    maxLength: f.maxLength ? { value: f.maxLength, message: `${label} must be at most ${f.maxLength} characters` } : undefined,
    min: f.min !== undefined ? { value: f.min, message: `${label} must be ≥ ${f.min}` } : undefined,
    max: f.max !== undefined ? { value: f.max, message: `${label} must be ≤ ${f.max}` } : undefined,
    pattern: f.pattern ?? (f.type === 'email' ? { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' } : undefined),
    validate: f.validate ? (v: unknown, values: Row) => f.validate!(v, values) : undefined,
  }
}

function SelectInput({ field, register, control, setValue, invalid, disabled }: Props & { invalid: boolean; disabled: boolean }) {
  const watched = useWatch({ control, name: Object.values(field.lookupParamsFrom ?? {}) })
  const params: Record<string, string | number | undefined> = {}
  Object.keys(field.lookupParamsFrom ?? {}).forEach((p, i) => { params[p] = (watched as unknown[])[i] as string | undefined })
  const waiting = !!field.lookupParamsFrom && Object.values(params).some((v) => !v)
  const { options: remote, loading } = useLookup(field.lookup && !waiting ? field.lookup : undefined, params)
  const options = field.options ?? remote
  const current = useWatch({ control, name: field.name })
  useEffect(() => {
    // clear a dependent selection that is no longer valid
    if (field.lookupParamsFrom && current && !loading && remote.length && !remote.some((o) => String(o.value) === String(current))) {
      setValue(field.name, '')
    }
  }, [remote, loading, current, field, setValue])
  return (
    <select id={field.name} className={`select ${invalid ? 'invalid' : ''}`} disabled={disabled || waiting} {...register(field.name, rules(field))}>
      <option value="">{waiting ? 'Select the parent first' : loading ? 'Loading…' : field.placeholder ?? `Select ${field.label.toLowerCase()}`}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/** Search-or-add customer; stores customer_id and optionally copies customer details into empty form fields. */
function CustomerInput({ field, control, setValue, invalid, disabled, row }: Props & { invalid: boolean; disabled: boolean }) {
  const tenantId = useWatch({ control, name: 'tenant_id' }) as string | undefined
  const values = useWatch({ control }) as Row
  const [picked, setPicked] = useState<Option | null>(null)
  const savedLabel = row?.customer_name ? `${row.customer_name}${row.customer_mobile ? ` · ${row.customer_mobile}` : ''}` : null

  const fill = async (id: number | string, known?: Row) => {
    const map = { tenant_id: 'tenant_id', ...(field.fillFromCustomer ?? {}) }
    try {
      const c = known ?? await http.get<Row>(`/customers/${id}/`)
      for (const [formField, col] of Object.entries(map)) {
        const cur = values[formField]
        if ((cur === '' || cur === undefined || cur === null) && c[col] !== null && c[col] !== undefined && c[col] !== '') {
          setValue(formField, String(c[col]), { shouldDirty: true })
        }
      }
    } catch { /* details are a convenience only */ }
  }

  if (disabled) return <div className="picked-customer"><b>{savedLabel ?? `#${values[field.name]}`}</b></div>
  return (
    <Controller name={field.name} control={control} rules={{ required: field.required ? `${field.label} is required` : false }}
      render={({ field: rf }) => (
        <CustomerPicker invalid={invalid} tenantId={tenantId ? Number(tenantId) : undefined}
          value={rf.value ? (picked ?? { value: rf.value as string, label: savedLabel ?? `Customer #${rf.value}` }) : null}
          onChange={(o) => { setPicked(o); rf.onChange(o ? String(o.value) : ''); if (o) void fill(o.value) }}
          onCreated={(c) => void fill(c.customer_id, c)} />
      )} />
  )
}

/** "Auto …" button under a field: fills it from another field (e.g. local name from the item name). */
function SuggestButton({ field, control, setValue, disabled }: Props & { disabled: boolean }) {
  const s = field.suggest!
  const source = useWatch({ control, name: s.from }) as string | undefined
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <span className="suggest-row">
      <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || busy || !String(source ?? '').trim()}
        onClick={async () => {
          setBusy(true); setError('')
          try {
            const v = await s.get(String(source).trim())
            if (v) setValue(field.name, v, { shouldDirty: true, shouldValidate: true })
            else setError('No suggestion for this name')
          } catch (e) { setError((e as { message?: string }).message ?? 'Could not suggest') } finally { setBusy(false) }
        }}>{busy ? 'Working…' : s.label}</button>
      {error && <span className="field-error">{error}</span>}
    </span>
  )
}

function IconField({ field, control, disabled }: Props & { disabled: boolean }) {
  const name = useWatch({ control, name: field.nameFrom ?? '__none' }) as string | undefined
  return (
    <Controller name={field.name} control={control} render={({ field: rf }) => (
      <IconInput value={(rf.value as string) ?? ''} name={name} disabled={disabled} onChange={rf.onChange} />
    )} />
  )
}

export function FormField(props: Props) {
  const { field: f, register, errors, mode } = props
  const err = errors[f.name]?.message as string | undefined
  const disabled = mode === 'edit' && !!f.readOnlyOnEdit
  const cls = (base: string) => `${base} ${err ? 'invalid' : ''}`
  const full = f.full || f.type === 'textarea' || f.type === 'customer' || f.type === 'icon'

  let input
  switch (f.type) {
    case 'textarea':
      input = <textarea id={f.name} className={cls('textarea')} placeholder={f.placeholder} disabled={disabled} {...register(f.name, rules(f))} />
      break
    case 'switch':
      input = (
        <label className="check" style={{ height: 42 }}>
          <input type="checkbox" disabled={disabled} {...register(f.name)} />
          <span className="switch" />
          <span className="muted">{f.placeholder ?? 'Enabled'}</span>
        </label>
      )
      break
    case 'select':
      input = <SelectInput {...props} invalid={!!err} disabled={disabled} />
      break
    case 'icon':
      input = <IconField {...props} disabled={disabled} />
      break
    case 'customer':
      input = <CustomerInput {...props} invalid={!!err} disabled={disabled} />
      break
    case 'date':
      input = (
        <Controller name={f.name} control={props.control} rules={rules(f)} render={({ field: rf }) => (
          <DateInput id={f.name} value={(rf.value as string) ?? ''} onChange={rf.onChange} onBlur={rf.onBlur} invalid={!!err} disabled={disabled} />
        )} />
      )
      break
    default: {
      const type = f.type === 'decimal' ? 'number' : f.type ?? 'text'
      const step = f.step ?? (f.type === 'decimal' ? '0.01' : f.type === 'number' ? '1' : undefined)
      input = (
        <input id={f.name} type={type} step={step} className={cls('input')} placeholder={f.placeholder} disabled={disabled}
          autoComplete={f.type === 'password' ? 'new-password' : 'off'}
          style={f.uppercase ? { textTransform: 'uppercase' } : undefined}
          {...register(f.name, { ...rules(f), valueAsNumber: false })} />
      )
    }
  }
  return (
    <div className={`field ${full ? 'full' : ''}`}>
      <label htmlFor={f.name}>{f.label}{f.required && <span className="req">*</span>}</label>
      {input}
      {f.suggest && <SuggestButton {...props} disabled={disabled} />}
      {err ? <span className="field-error">{err}</span> : f.help && <span className="field-help">{f.help}</span>}
    </div>
  )
}
