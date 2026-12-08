/** Badge tone per status value found in the database. */
const TONES: Record<string, string> = {
  COLLECTED_TAGGED: 'b-blue', RECEIVED: 'b-blue', WASHING: 'b-cyan', IRONING: 'b-violet',
  READY_TO_DELIVER: 'b-amber', PAYMENTS_DONE: 'b-green', DELIVERED: 'b-slate', CANCELLED: 'b-red',
  UNPAID: 'b-red', PARTIAL: 'b-amber', PAID: 'b-green',
  REQUESTED: 'b-blue', CONFIRMED: 'b-cyan', ASSIGNED: 'b-violet', PICKED_UP: 'b-green',
  PENDING: 'b-amber', OUT_FOR_DELIVERY: 'b-violet', FAILED: 'b-red',
  ACTIVE: 'b-green', INACTIVE: 'b-slate', LOCKED: 'b-red',
  IN: 'b-green', OUT: 'b-amber',
  CASH: 'b-green', FARWAN: 'b-violet', CARD: 'b-blue', CREDIT: 'b-amber', CHEQUE: 'b-slate', UPI: 'b-violet', BANK: 'b-cyan',
  CREATE: 'b-green', UPDATE: 'b-blue', DELETE: 'b-red', STATUS: 'b-violet', COLLECT: 'b-cyan', PAY: 'b-amber', SAVE: 'b-blue', LOGIN: 'b-slate',
}
export const tone = (status: string | null | undefined) => TONES[status ?? ''] ?? 'b-slate'

export const ORDER_FLOW = ['COLLECTED_TAGGED', 'WASHING', 'IRONING', 'READY_TO_DELIVER', 'PAYMENTS_DONE', 'DELIVERED']
export const ORDER_STATUS_LABEL: Record<string, string> = {
  COLLECTED_TAGGED: 'Collected & tagged', RECEIVED: 'Received', WASHING: 'Washing', IRONING: 'Ironing',
  READY_TO_DELIVER: 'Ready to deliver', PAYMENTS_DONE: 'Payment done', DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
}
export const STATUS_COLORS: Record<string, string> = {
  COLLECTED_TAGGED: '#3b82f6', WASHING: '#06b6d4', IRONING: '#8b5cf6', READY_TO_DELIVER: '#f59e0b', PAYMENTS_DONE: '#10b981',
}
export const flowIndex = (s: string) => (s === 'RECEIVED' ? 0 : ORDER_FLOW.indexOf(s))
