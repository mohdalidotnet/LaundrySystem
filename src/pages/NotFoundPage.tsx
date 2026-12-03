import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui/Misc'

export default function NotFoundPage() {
  return <div className="card"><EmptyState icon={<Compass size={24} />} title="Page not found" message="The page you are looking for does not exist."
    action={<Link className="btn btn-primary" to="/">Go home</Link>} /></div>
}
