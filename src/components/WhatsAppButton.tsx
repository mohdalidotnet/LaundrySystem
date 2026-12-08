import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { api } from '../services/api'
import type { ApiError } from '../types'
import { Button } from './ui/Button'

interface Share { phone: string | null; number_source: string | null; customer_name: string; text: string; url: string | null }

/** "Send on WhatsApp": the server writes the receipt as a message; WhatsApp opens on the customer's number with the
 *  text filled in, and the user presses Send. `endpoint` is /orders/{id}/whatsapp/ or /collections/{id}/whatsapp/. */
export function WhatsAppButton({ endpoint, onError, size }: { endpoint: string; onError: (msg: string) => void; size?: 'sm' | 'md' }) {
  const [busy, setBusy] = useState(false)
  const send = async () => {
    // open the tab right away (inside the click) so the browser does not block it as a pop-up
    const tab = window.open('', '_blank')
    setBusy(true); onError('')
    try {
      const { data } = await api.get<Share>(endpoint)
      if (!data.url) {
        tab?.close()
        onError(`${data.customer_name} has no WhatsApp or mobile number. Add it on the customer first.`)
        return
      }
      if (tab) tab.location.href = data.url
      else window.location.href = data.url
    } catch (e) {
      tab?.close()
      onError((e as ApiError).message || 'The WhatsApp message could not be prepared.')
    } finally { setBusy(false) }
  }
  return <Button variant="secondary" size={size} icon={<MessageCircle size={16} />} disabled={busy} onClick={send}
    title="Opens WhatsApp on the customer's number with the receipt filled in">Send on WhatsApp</Button>
}
