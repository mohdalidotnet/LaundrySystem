import type { DashboardData, Order, Row } from '../types'
import { http } from './api'
import { resource } from './crud.service'

export const ordersApi = {
  ...resource<Order>('orders'),
  board: (params?: Row) => http.get<Record<string, Order[]>>('/orders/board/', { params }),
  setStatus: (id: number, status: string, note?: string) => http.post<Order>(`/orders/${id}/status/`, { status, note }),
  bulkStatus: (order_ids: number[], status: string, note?: string) =>
    http.post<{ status: string; updated: { order_id: number; order_no: string }[]; failed: { order_id: number; order_no: string | null; error: string }[] }>(
      '/orders/bulk-status/', { order_ids, status, note }),
  collect: (id: number, body: { amount: number; discount?: number; tran_type: string; tran_ref?: string; idempotency_key?: string }) =>
    http.post<Order>(`/orders/${id}/collect/`, body),
  updateItems: (id: number, items: Row[], delivery_on?: string | null) =>
    http.put<Order>(`/orders/${id}/items/`, { items, delivery_on }),
}

export const dashboardApi = {
  get: (params?: Row) => http.get<DashboardData>('/dashboard/', { params }),
  report: (params: Row) => http.get<Row>('/reports/summary/', { params }),
}

export const pricesApi = {
  matrix: (params?: Row) => http.get<Row>('/prices/matrix/', { params }),
  upsert: (rows: Row[], tenant_id?: number) =>
    http.post<Row[]>(`/prices/upsert/${tenant_id ? `?tenant_id=${tenant_id}` : ''}`, rows),
}

export const rightsApi = {
  matrix: (roleId: number) => http.get<Row>(`/role-rights/matrix/${roleId}/`),
  save: (roleId: number, rights: Row[]) => http.put<Row>(`/role-rights/matrix/${roleId}/`, { rights }),
}
