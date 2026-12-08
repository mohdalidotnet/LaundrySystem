import type { ReactNode } from 'react'
import type { Option, Row } from '../../types'
import type { Column } from '../ui/DataGrid'

export type FieldType = 'text' | 'email' | 'tel' | 'number' | 'decimal' | 'date' | 'time' | 'textarea' | 'switch' | 'select' | 'password' | 'customer' | 'icon'

export interface FieldDef {
  name: string
  label: string
  type?: FieldType
  required?: boolean
  min?: number
  max?: number
  minLength?: number
  maxLength?: number
  pattern?: { value: RegExp; message: string }
  options?: Option[]
  /** name of /api/lookups/<name>/ to populate a select */
  lookup?: string
  /** lookup query params taken from other form values, e.g. { tenant_id: 'tenant_id' } */
  lookupParamsFrom?: Record<string, string>
  full?: boolean
  placeholder?: string
  help?: string
  createOnly?: boolean
  editOnly?: boolean
  readOnlyOnEdit?: boolean
  defaultValue?: unknown
  step?: string
  uppercase?: boolean
  validate?: (value: unknown, values: Row) => string | true
  /** type 'customer': form field ← customer column, filled when a customer is picked (only if still empty) */
  fillFromCustomer?: Record<string, string>
  /** a button under the input that fills it from another field, e.g. local name from the item name */
  suggest?: { label: string; from: string; get: (source: string) => Promise<string> }
  /** type 'icon': form field holding the item name, used to guess an emoji preview */
  nameFrom?: string
}

export interface FilterDef {
  name: string
  label: string
  options?: Option[]
  lookup?: string
}

export interface ResourceConfig {
  title: string
  singular: string
  subtitle?: string
  endpoint: string
  idKey: string
  /** admn_screen_path_settings.ui_path whose rights guard this resource */
  screen: string
  columns: Column[]
  fields: FieldDef[]
  scope?: 'global' | 'tenant' | 'branch'
  searchPlaceholder?: string
  filters?: FilterDef[]
  /** one-click filter chips under the toolbar (e.g. by status); '' = All */
  chips?: { name: string; options: Option[]; allLabel?: string }
  defaultOrdering?: string
  /** date column with a server-side range filter (?<column>_from=&<column>_to=) shown as From / To inputs */
  dateFilter?: { column: string; label?: string }
  /** query params applied when the grid first loads (e.g. a page-level branch filter) */
  initialFilters?: Record<string, string | number | boolean | undefined>
  canCreate?: boolean
  canEdit?: boolean
  canDelete?: boolean
  deleteLabel?: string
  /** label of the row used in confirmations/toasts */
  label?: (row: Row) => string
  detail?: (row: Row) => [string, ReactNode][]
  rowActions?: (row: Row, reload: () => void) => ReactNode
  toPayload?: (values: Row, mode: 'create' | 'edit') => Row
  /** extra buttons in the grid toolbar (e.g. a bulk action) */
  toolbar?: (reload: () => void) => ReactNode
}
