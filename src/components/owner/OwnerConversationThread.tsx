'use client'

import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { Send, Calendar, Clock, Video, MapPin, CheckCircle, Hourglass, AlertCircle } from 'lucide-react'
import AppointmentResumeWidget from '@/components/owner/AppointmentResumeWidget'
import VideoCallRoom from '@/components/video/VideoRoom'
import { linkify } from '@/lib/linkify'
import { stripSystemPrefix } from '@/lib/conversations/system-messages'
import { groupMessages } from '@/lib/conversations/groupMessages'
import { useConversationRealtime } from '@/hooks/useConversationRealtime'
import { formatDate, formatAppointmentSlot } from '@/lib/utils/date'

type MessageRow = {
  id: string
  sender_profile_id: string
  sender_role: string
  body: string
  attachment_path: string | null
  read_by_recipient: boolean
  created_at: string
  profiles: { full_name: string } | null
}

type AppointmentMeta = {
  appointment_type?: string
  modality?: string
} | null

export type ChatAppointmentInfo = {
  id:        string
  date:      string                     // 'YYYY-MM-DD'
  time:      string                     // 'HH:MM[:SS]'
  isVirtual: boolean
  /** 'presencial' | 'videollamada' | null — legacy rows can have is_virtual
   *  true with modality null, so the join button's isVideo prop must fall
   *  back to isVirtual (see VideoRoom.tsx). */
  modality:  string | null
  status:    'pending' | 'confirmed' | 'cancelled' | 'completed' | 'expired'
  petName:   string
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
}

function statusPill(status: ChatAppointmentInfo['status']) {
  if (status === 'confirmed') return { label: 'Confirmada', color: '#15803d', bg: '#dcfce7', Icon: CheckCircle }
  if (status === 'pending')   return { label: 'Pendiente',  color: '#b45309', bg: '#fef3c7', Icon: Hourglass }
  if (status === 'cancelled') return { label: 'Cancelada',  color: '#b91c1c', bg: '#fee2e2', Icon: AlertCircle }
  if (status === 'expired')   return { label: 'Inasistida', color: '#6b7280', bg: '#f3f4f6', Icon: AlertCircle }
  return { label: 'Completada', color: '#6b7280', bg: '#f3f4f6', Icon: CheckCircle }
}

export default function OwnerConversationThread({
  conversationId,
  initialMessages,
  myProfileId,
  isClosed,
  appointmentMeta,
  appointmentInfo,
  vetId,
  petId,
  viewerRole,
}: {
  conversationId:    string
  initialMessages:   MessageRow[]
  myProfileId:       string
  isClosed:          boolean
  appointmentMeta?:  AppointmentMeta
  appointmentInfo?:  ChatAppointmentInfo | null
  vetId?:            string
  petId?:            string | null
  /** Required: the role of the user *viewing* this thread — drives whether
   *  the resume widget appears, which video-join control renders, etc. No
   *  default on purpose; a missing prop should be a TypeScript error, not
   *  an invisible vet-as-owner mis-render. */
  viewerRole:        'pet_owner' | 'veterinarian'
}) {
  const [messages, setMessages]         = useState<MessageRow[]>(initialMessages)
  const [body, setBody]                 = useState('')
  const [sending, setSending]           = useState(false)
  const [error, setError]               = useState('')
  const [widgetDismissed, setDismissed] = useState(false)
  const bottomRef                       = useRef<HTMLDivElement>(null)
  const textareaRef                     = useRef<HTMLTextAreaElement>(null)
  const isFirstScroll                   = useRef(true)

  const isAppointmentThread = Boolean(appointmentMeta?.appointment_type)
  const vetHasReplied       = messages.some(m => m.sender_role !== 'pet_owner')
  const showResumeWidget    = !appointmentInfo
                               && isAppointmentThread
                               && vetHasReplied
                               && !widgetDismissed
                               && viewerRole === 'pet_owner'

  useEffect(() => {
    fetch(`/api/conversations/${conversationId}/read`, { method: 'POST' }).catch(() => {})
  }, [conversationId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: isFirstScroll.current ? 'auto' : 'smooth',
      block:    'end',
    })
    isFirstScroll.current = false
  }, [messages])

  const handleNewMessage = useCallback((data: MessageRow) => {
    setMessages(prev => {
      if (prev.some(m => m.id === data.id)) return prev
      return [...prev, data]
    })
  }, [])

  useConversationRealtime({
    conversationId,
    myProfileId,
    isClosed,
    onNewMessage: handleNewMessage,
  })

  const handleSend = async () => {
    const trimmed = body.trim()
    if (!trimmed || sending || isClosed) return
    setSending(true); setError('')
    setBody('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    const tempId = `temp-${Date.now()}`
    const tempMessage: MessageRow = {
      id: tempId,
      sender_profile_id: myProfileId,
      sender_role: viewerRole,
      body: trimmed,
      attachment_path: null,
      read_by_recipient: false,
      created_at: new Date().toISOString(),
      profiles: null,
    }

    setMessages(prev => [...prev, tempMessage])

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al enviar')
      }
      setMessages(prev => prev.map(m => m.id === tempId ? data.message : m))
    } catch (err: any) {
      setError(err.message ?? 'Error al enviar')
      setMessages(prev => prev.filter(m => m.id !== tempId))
      setBody(trimmed)
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setBody(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`
  }

  const days = useMemo(() => groupMessages(messages, myProfileId), [messages, myProfileId])
  const apptType    = (appointmentMeta?.appointment_type === 'inmediata' ? 'inmediata' : 'programada') as 'inmediata' | 'programada'
  const apptModality = (appointmentMeta?.modality === 'videollamada' ? 'videollamada' : 'presencial') as 'presencial' | 'videollamada'

  return (
    <div className="vp-thread">
      <style>{`
        .vp-thread { display:flex; flex-direction:column; min-height:calc(100vh - 220px); }
        .vp-thread .stream { flex:1; overflow:auto; padding:4px 2px 12px; }
        .vp-thread .day-divider { display:flex; align-items:center; gap:10px; margin:18px 4px 12px; }
        .vp-thread .day-divider::before, .vp-thread .day-divider::after { content:''; flex:1; height:1px; background:var(--vp-border); }
        .vp-thread .day-divider span { font-size:11px; color:var(--vp-muted); font-weight:600; text-transform:uppercase; letter-spacing:.05em; }
        .vp-thread .burst { margin-bottom:10px; }
        .vp-thread .burst.mine  { padding-left:48px; }
        .vp-thread .burst.them  { padding-right:48px; }
        .vp-thread .sender { font-size:11px; font-weight:700; color:var(--vp-brand); margin:0 4px 4px; }
        .vp-thread .burst.mine .sender { text-align:right; color:var(--vp-muted); }
        .vp-thread .bubble {
          max-width:100%; padding:9px 13px; font-size:13.5px; line-height:1.45;
          white-space:pre-wrap; word-break:break-word;
          display:inline-block; border:1px solid transparent;
        }
        .vp-thread .burst.mine .bubble {
          background:var(--vp-brand); color:#fff;
          border-radius:14px 14px 4px 14px; margin-left:auto; display:block; width:fit-content;
        }
        .vp-thread .burst.them .bubble {
          background:var(--vp-surface); color:var(--vp-ink);
          border-radius:14px 14px 14px 4px; border-color:var(--vp-border); width:fit-content;
        }
        .vp-thread .burst.mine .bubble + .bubble { border-radius:14px 4px 4px 14px; margin-top:2px; }
        .vp-thread .burst.them .bubble + .bubble { border-radius:4px 14px 14px 4px; margin-top:2px; }
        .vp-thread .burst.mine .bubble:last-child { border-bottom-right-radius:14px; }
        .vp-thread .burst.them .bubble:last-child { border-bottom-left-radius:14px; }
        .vp-thread .system-bubble {
          background:linear-gradient(135deg, var(--vp-brand-tint), var(--vp-brand-soft));
          border:1px solid var(--vp-brand-soft) !important; color:var(--vp-ink) !important;
          border-radius:12px !important;
        }
        .vp-thread .ts {
          font-size:10.5px; color:var(--vp-muted); margin:3px 6px 0;
          text-align:right;
        }
        .vp-thread .burst.them .ts { text-align:left; }
        .vp-thread .composer {
          display:flex; align-items:flex-end; gap:8px;
          background:var(--vp-white); border-radius:16px;
          border:1.5px solid var(--vp-border);
          padding:6px 6px 6px 14px; position:sticky; bottom:12px;
        }
        .vp-thread .composer:focus-within { border-color:var(--vp-brand); }
        .vp-thread .composer textarea {
          flex:1; border:none; outline:none; resize:none; max-height:140px;
          font:inherit; font-size:13.5px; line-height:1.45; color:var(--vp-ink);
          background:transparent; padding:6px 0;
        }
        .vp-thread .send-btn {
          width:34px; height:34px; border-radius:10px; flex-shrink:0;
          border:none; display:flex; align-items:center; justify-content:center;
          transition:background .15s, transform .1s;
        }
        .vp-thread .send-btn:not(:disabled):active { transform:scale(0.94); }
        .vp-thread a { word-break:break-all; }
      `}</style>

      {/* Resume widget (legacy: when no appointment metadata is wired) */}
      {showResumeWidget && vetId && petId && (
        <AppointmentResumeWidget
          conversationId={conversationId}
          appointmentType={apptType}
          modality={apptModality}
          vetId={vetId}
          petId={petId}
          onDismiss={() => setDismissed(true)}
        />
      )}

      {/* Appointment header (when conversation is linked to a real appointment) */}
      {appointmentInfo && (
        <AppointmentHeader info={appointmentInfo} viewerRole={viewerRole} />
      )}

      {/* Stream */}
      <div className="stream">
        {messages.length === 0 && (
          <p style={{ textAlign: 'center', color: 'var(--vp-muted)', fontSize: 13, marginTop: 24 }}>
            No hay mensajes aún. Sé el primero en escribir.
          </p>
        )}

        {days.map(day => (
          <div key={day.date}>
            <div className="day-divider"><span>{day.date}</span></div>

            {day.bursts.map((burst, bi) => {
              const lastTs = burst.messages[burst.messages.length - 1].created_at
              const hasTemp = burst.messages.some(m => m.id.toString().startsWith('temp-'))
              return (
                <div key={`${day.date}-${bi}`} className={`burst ${burst.isMine ? 'mine' : 'them'}`}>
                  {!burst.isMine && burst.senderName && !burst.isSystem && (
                    <p className="sender">{burst.senderName}</p>
                  )}
                  {burst.messages.map(msg => (
                    <div
                      key={msg.id}
                      className={`bubble ${burst.isSystem ? 'system-bubble' : ''}`}
                      style={msg.id.toString().startsWith('temp-') ? { opacity: 0.7 } : undefined}
                    >
                      {linkify(stripSystemPrefix(msg.body))}
                    </div>
                  ))}
                  <p className="ts">{hasTemp ? 'Enviando...' : formatTime(lastTs)}</p>
                </div>
              )
            })}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {isClosed ? (
        <div style={{
          background: 'var(--vp-surface)', borderRadius: 12,
          padding: '10px 16px', textAlign: 'center',
          border: '1px solid var(--vp-border)',
        }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-muted)' }}>
            Esta conversación está cerrada
          </p>
        </div>
      ) : (
        <div className="composer">
          <textarea
            ref={textareaRef}
            value={body}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Mensaje…"
            rows={1}
            maxLength={5000}
          />
          <button
            onClick={handleSend}
            disabled={!body.trim() || sending}
            className="send-btn"
            style={{
              background: body.trim() ? 'var(--vp-brand)' : 'var(--vp-surface)',
              color:      body.trim() ? '#fff' : 'var(--vp-muted)',
              cursor:     body.trim() && !sending ? 'pointer' : 'default',
            }}
            aria-label="Enviar"
          >
            <Send size={15} strokeWidth={2.25} />
          </button>
        </div>
      )}

      {error && (
        <p style={{ fontSize: 12, color: '#dc2626', margin: '6px 0 0', fontWeight: 600 }}>{error}</p>
      )}
    </div>
  )
}

/* ── Appointment header (sticky widget on top of the stream) ── */
function AppointmentHeader({ info, viewerRole }: { info: ChatAppointmentInfo; viewerRole: string }) {
  const pill = statusPill(info.status)
  const PillIcon = pill.Icon
  const cleanDate = (info.date || '').split('T')[0]
  const dateLabel = formatDate(cleanDate, {
    customOptions: { weekday: 'short', day: 'numeric', month: 'short' }
  }) || info.date
  const slotFormatted = formatAppointmentSlot(cleanDate, info.time, {
    modality: info.modality,
  })
  const timeLabel = slotFormatted || (info.time || '').slice(0, 5) || 'Por definir'
  const showVideo = (info.isVirtual || info.modality === 'videollamada') && info.status === 'confirmed'

  return (
    <div style={{
      background: 'var(--vp-white)', border: '1px solid var(--vp-border)',
      borderRadius: 14, padding: '10px 12px', marginBottom: 12,
      display: 'flex', alignItems: 'center', gap: 12,
    }}>
      <div style={{
        width: 38, height: 38, borderRadius: 10, flexShrink: 0,
        background: info.isVirtual
          ? 'linear-gradient(135deg, #6366f1, #818cf8)'
          : 'var(--vp-brand-soft)',
        color: info.isVirtual ? '#fff' : 'var(--vp-brand)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {info.isVirtual ? <Video size={17} strokeWidth={2} /> : <MapPin size={17} strokeWidth={2} />}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 2 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--vp-ink)', textTransform: 'capitalize' }}>
            {info.isVirtual ? 'Videollamada' : 'Cita presencial'}
          </span>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 3,
            fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999,
            background: pill.bg, color: pill.color,
          }}>
            <PillIcon size={9} strokeWidth={2.5} /> {pill.label}
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 11.5, color: 'var(--vp-muted)', display: 'flex', gap: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, textTransform: 'capitalize' }}>
            <Calendar size={10} /> {dateLabel}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <Clock size={10} /> {timeLabel}
          </span>
        </p>
      </div>

      {showVideo && viewerRole === 'pet_owner' && (
        <div style={{ flexShrink: 0 }}>
          <VideoCallRoom
            variant="compact"
            appointmentId={info.id}
            petName={info.petName}
            dateLabel={`${dateLabel} · ${timeLabel}`}
            isVideo={info.isVirtual || info.modality === 'videollamada'}
          />
        </div>
      )}
      {showVideo && viewerRole !== 'pet_owner' && (
        <div style={{ flexShrink: 0 }}>
          <VetVideoJoinButtonCompact appointmentId={info.id} petName={info.petName} />
        </div>
      )}
    </div>
  )
}

function VetVideoJoinButtonCompact({ appointmentId, petName }: { appointmentId: string; petName: string }) {
  const url = `/vet/appointments/${appointmentId}`
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Unirse a la videollamada con ${petName}`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '7px 12px', borderRadius: 10, textDecoration: 'none',
        background: 'linear-gradient(135deg,#6366f1,#818cf8)',
        color: '#fff', fontSize: 12, fontWeight: 700,
      }}
    >
      <Video size={12} strokeWidth={2.5} />
      Unirse
    </a>
  )
}
