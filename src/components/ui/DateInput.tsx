import { CalendarDays } from 'lucide-react'
import { useRef, useState, type CSSProperties } from 'react'
import { dmyToIso, isoToDmy } from '../../utils/format'

interface Props {
  /** yyyy-mm-dd (API format) or '' */
  value: string | null | undefined
  /** receives yyyy-mm-dd, or '' when cleared */
  onChange: (iso: string) => void
  min?: string
  max?: string
  id?: string
  invalid?: boolean
  disabled?: boolean
  placeholder?: string
  style?: CSSProperties
  onBlur?: () => void
  'aria-label'?: string
}

/** Typing digits only: 01122026 → 01/12/2026. */
function mask(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 8)
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')
}

/**
 * Date field shown and typed as dd/mm/yyyy whatever the computer's language, with a calendar button.
 * The browser's own date input follows the OS locale, so it is only used (hidden) to open the calendar.
 */
export function DateInput({ value, onChange, min, max, id, invalid, disabled, placeholder = 'dd/mm/yyyy', style, onBlur, ...rest }: Props) {
  const [text, setText] = useState(isoToDmy(value))
  const [bad, setBad] = useState(false)
  const [shown, setShown] = useState(value)
  const picker = useRef<HTMLInputElement>(null)

  // follow changes made from outside (reset, presets, calendar)
  if (value !== shown) { setShown(value); setText(isoToDmy(value)); setBad(false) }

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max)
  const type = (raw: string) => {
    const t = mask(raw)
    setText(t)
    if (!t) { setBad(false); onChange(''); return }
    if (t.length === 10) {
      const iso = dmyToIso(t)
      const ok = !!iso && inRange(iso)
      setBad(!ok)
      if (ok && iso !== value) onChange(iso!)
    }
  }
  const blur = () => {
    // an unfinished or impossible date goes back to the last valid value
    if (text && (text.length !== 10 || bad)) { setText(isoToDmy(value)); setBad(false) }
    onBlur?.()
  }
  const openCalendar = () => {
    const el = picker.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }

  return (
    <div className={`date-input ${invalid || bad ? 'invalid' : ''}`} style={style}>
      <input id={id} className={`input ${invalid || bad ? 'invalid' : ''}`} inputMode="numeric" autoComplete="off" maxLength={10}
        placeholder={placeholder} value={text} disabled={disabled} aria-label={rest['aria-label']} aria-invalid={invalid || bad || undefined}
        title={bad ? 'Enter a valid date as dd/mm/yyyy' : undefined}
        onChange={(e) => type(e.target.value)} onBlur={blur} />
      <button type="button" className="date-input-btn" onClick={openCalendar} disabled={disabled} aria-label="Open calendar" tabIndex={-1}>
        <CalendarDays size={16} />
      </button>
      <input ref={picker} type="date" className="date-input-native" tabIndex={-1} aria-hidden="true" value={value ?? ''} min={min} max={max}
        disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
