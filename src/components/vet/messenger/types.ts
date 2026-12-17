import type { MessageRow } from '@/app/actions/conversations'
import { formatDate as formatDateUtil } from '@/lib/utils/date'

export type ConvItem = {
  id: string
  subject: string
  status: string
  last_message_at: string
  otherName: string
  otherAvatar: string | null
  otherId: string | null
  otherRole: string | null
  otherGender?: string | null
  petName: string | null
  unread: number
  lastMessage: { body: string; created_at: string; isMine: boolean } | null
}

export type ConfirmModalState = {
  isOpen: boolean
  title: string
  message: string
  confirmText?: string
  isDestructive?: boolean
  onConfirm: () => void
  onCancel?: () => void
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const isToday = d.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday = d.toDateString() === yesterday.toDateString()
  if (isToday) return 'Hoy'
  if (isYesterday) return 'Ayer'
  return formatDateUtil(iso, { customOptions: { weekday: 'long', day: 'numeric', month: 'long' } })
}

export function groupByDay(messages: MessageRow[]): { date: string; messages: MessageRow[] }[] {
  const days: { date: string; messages: MessageRow[] }[] = []
  let currentDay = ''
  for (const msg of messages) {
    const day = new Date(msg.created_at).toDateString()
    if (day !== currentDay) {
      currentDay = day
      days.push({ date: msg.created_at, messages: [] })
    }
    days[days.length - 1].messages.push(msg)
  }
  return days
}
