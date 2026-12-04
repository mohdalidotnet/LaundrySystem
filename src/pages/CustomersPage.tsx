import { ShoppingBag } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CrudPage } from '../components/crud/CrudPage'
import { Button } from '../components/ui/Button'
import { customersConfig } from '../config/resources'
import { useAuth } from '../contexts/AuthContext'

export default function CustomersPage() {
  const navigate = useNavigate()
  const { rights } = useAuth()
  const canOrder = rights('/orders').can_add
  return <CrudPage config={{ ...customersConfig, rowActions: (row) => canOrder && row.active
    ? <Button size="sm" variant="secondary" icon={<ShoppingBag size={14} />} onClick={() => navigate(`/orders/new?customer=${row.customer_id}`)}>Order</Button>
    : null }} />
}
