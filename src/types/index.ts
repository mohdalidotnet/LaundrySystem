/* Shapes returned by the Django REST API (column names mirror the database). */

export type ID = number

export interface Paginated<T> {
  count: number
  page: number
  page_size: number
  total_pages: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface ApiError {
  status: number
  code: string
  message: string
  fieldErrors: Record<string, string>
}

export interface Option {
  value: string | number
  label: string
  tenant_id?: number
  inst_id?: number
}

export interface ScreenRight {
  screen_id: ID
  screen_name: string
  ui_path: string
  can_view: boolean
  can_add: boolean
  can_edit: boolean
  can_delete: boolean
}

export interface MenuModule {
  mod_id: ID
  mod_name: string
  screens: ScreenRight[]
}

export type RoleCode = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'BRANCH_MANAGER' | 'COUNTER_STAFF' | 'DRIVER' | 'CUSTOMER'

export interface Profile {
  user_id: ID
  username: string
  user_full_name: string
  email: string | null
  mobile: string | null
  address: string | null
  inst_id: number
  branch_id: number | null
  tenant_id: number | null
  tenant_name: string | null
  role_id: ID
  role_code: RoleCode
  role_description: string
  customer_id: number | null
  driver_id: number | null
  status: string
  currency: string
}

export interface Session {
  access: string
  refresh: string
  token_type: string
  expires_in: number
  user: Profile
  menu: MenuModule[]
}

export interface OrderLine {
  order_det_id: ID
  item_id: ID
  service_type_id: ID
  item_name: string
  service_name: string
  nos: number
  unit_price: number
  tax_percent: number
  extra_percent: number
  reduction_percent: number
  line_base: number
  service_adjustment: number
  tax_amount: number
  cost: number
  status: string
}

export interface HistoryEntry {
  history_id: ID
  status: string
  changed_by: number
  changed_at: string
  note: string | null
}

export interface Collection {
  collection_id: ID
  order_id: ID
  order_no: string
  customer_id: ID
  customer_name: string | null
  collected_amount: number
  /** discount given with this payment (customer_collection.discount_amount) */
  discount_amount?: number
  receipt_no: string
  tran_type: string
  tran_ref: string | null
  collected_date: string
  business_date: string
  active: boolean
  inst_id: number
  inst_name: string | null
}

export interface Delivery {
  delivery_id: ID
  order_id: ID
  order_no: string
  customer_name: string
  driver_id: ID | null
  driver_name: string | null
  vehicle_id: ID | null
  vehicle_no: string | null
  delivery_status: string
  delivered_at: string | null
  received_by_name: string | null
  notes: string | null
  created_at: string
  inst_name: string | null
}

export interface Order {
  order_id: ID
  order_no: string
  tag_code: string
  customer_id: ID
  customer_name: string
  customer_mobile: string
  booking_id: ID | null
  order_date: string
  total_item: number
  service_mode: string
  item_total: number
  service_amount: number
  tax_amount: number
  total_due: number
  advance: number
  balance: number
  /** the customer's earlier unpaid orders (order detail only) */
  previous_unpaid?: { count: number; total: number; orders: { order_id: ID; order_no: string; order_date: string; balance: number }[] }
  payment_status: 'UNPAID' | 'PARTIAL' | 'PAID'
  status: string
  delivery_on: string | null
  cancelled_reason: string | null
  inst_id: ID
  inst_name: string | null
  tenant_id: ID
  created_at: string
  details?: OrderLine[]
  history?: HistoryEntry[]
  collections?: Collection[]
  deliveries?: Delivery[]
}

export interface DashboardData {
  today: string
  kpis: {
    orders_today: number
    billed_today: number
    collected_today: number
    open_orders: number
    ready_to_deliver: number
    outstanding_balance: number
    pending_pickups: number
    active_customers: number | null
  }
  status_counts: Record<string, number>
  trend: { date: string; orders: number; billed: number; collected: number }[]
  payment_mix: { tran_type: string; amount: number; n: number }[]
  /** today only: CASH, CARD, FARWAN, CHEQUE, then DISCOUNT */
  collections_today?: { tran_type: string; amount: number; n: number }[]
  recent_orders: Pick<Order, 'order_id' | 'order_no' | 'customer_name' | 'order_date' | 'status' | 'payment_status' | 'total_due' | 'balance'>[]
  upcoming_pickups: { booking_id: ID; booking_date: string; booking_time: string; status: string; customer__customer_name: string; pickup_address: string | null }[]
}

export type Row = Record<string, any>
