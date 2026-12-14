'use client'

import React, { useState, useEffect } from 'react'
import type { ConvItem, ConfirmModalState } from './types'
import { ConversationSidebar } from './components/ConversationSidebar'
import { MessageThread } from './components/MessageThread'
import { EmptyThreadView } from './components/EmptyThreadView'
import { ConfirmActionModal } from './components/ConfirmActionModal'

export type { ConvItem } from './types'

interface VetMessengerLayoutProps {
  myProfileId: string
  myName: string
  myAvatar: string | null
  conversations: ConvItem[]
  initialSelectedId?: string
}

export default function VetMessengerLayout({
  myProfileId,
  myName,
  myAvatar,
  conversations,
  initialSelectedId,
}: VetMessengerLayoutProps) {
  const [active, setActive] = useState<ConvItem | null>(null)
  const [search, setSearch] = useState('')
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [pinnedIds, setPinnedIds] = useState<string[]>([])
  const [localConvs, setLocalConvs] = useState<ConvItem[]>(conversations)

  // Custom non-blocking confirm modal state
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  })

  useEffect(() => {
    const seenOwnerIds = new Set<string>()
    const deduped: ConvItem[] = []
    for (const c of conversations) {
      const ownerKey = c.otherId ?? c.id
      if (!seenOwnerIds.has(ownerKey)) {
        seenOwnerIds.add(ownerKey)
      }
      deduped.push(c)
    }
    setLocalConvs(deduped)
  }, [conversations])

  useEffect(() => {
    if (initialSelectedId && localConvs.length > 0) {
      const found = localConvs.find((c) => c.id === initialSelectedId)
      if (found) {
        setActive(found)
        setMobilePanelOpen(true)
        setLocalConvs((prev) => {
          const item = prev.find((c) => c.id === initialSelectedId)
          if (!item || item.unread === 0) return prev
          return prev.map((c) => (c.id === initialSelectedId ? { ...c, unread: 0 } : c))
        })
      }
    }
  }, [initialSelectedId, localConvs])

  useEffect(() => {
    const stored = localStorage.getItem('vetplatform_pinned_chats')
    if (stored) {
      try {
        setPinnedIds(JSON.parse(stored))
      } catch (e) {
        console.error(e)
      }
    }
  }, [])

  const handlePinToggle = (id: string) => {
    const next = pinnedIds.includes(id)
      ? pinnedIds.filter((x) => x !== id)
      : [...pinnedIds, id]
    setPinnedIds(next)
    localStorage.setItem('vetplatform_pinned_chats', JSON.stringify(next))
  }

  const handleDelete = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: '¿Eliminar conversación?',
      message:
        'Se borrarán todos los mensajes de forma permanente y el chat dejará de aparecer en tu lista.',
      confirmText: 'Eliminar',
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
          if (res.ok) {
            setLocalConvs((prev) => prev.filter((c) => c.id !== id))
            setActive(null)
          }
        } catch (e) {
          console.error(e)
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }))
      },
      onCancel: () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }))
      },
    })
  }

  const handleClear = (id: string): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmModal({
        isOpen: true,
        title: '¿Vaciar conversación?',
        message:
          '¿Estás seguro de que deseas vaciar esta conversación? Todos los mensajes serán eliminados de forma permanente.',
        confirmText: 'Vaciar',
        isDestructive: true,
        onConfirm: async () => {
          try {
            const res = await fetch(`/api/conversations/${id}?clear=true`, { method: 'DELETE' })
            if (res.ok) {
              setLocalConvs((prev) =>
                prev.map((c) => (c.id === id ? { ...c, lastMessage: null } : c))
              )
              resolve(true)
            } else {
              resolve(false)
            }
          } catch (e) {
            console.error(e)
            resolve(false)
          }
          setConfirmModal((prev) => ({ ...prev, isOpen: false }))
        },
        onCancel: () => {
          resolve(false)
          setConfirmModal((prev) => ({ ...prev, isOpen: false }))
        },
      })
    })
  }

  const filtered = localConvs.filter(
    (c) =>
      search.trim() === '' ||
      c.otherName.toLowerCase().includes(search.toLowerCase())
  )

  const sorted = [...filtered].sort((a, b) => {
    const aPinned = pinnedIds.includes(a.id)
    const bPinned = pinnedIds.includes(b.id)
    if (aPinned && !bPinned) return -1
    if (!aPinned && bPinned) return 1
    return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
  })

  const totalUnread = localConvs.reduce((s, c) => s + c.unread, 0)

  const handleSelectConv = (conv: ConvItem) => {
    setActive(conv)
    setMobilePanelOpen(true)
    setLocalConvs((prev) => {
      const item = prev.find((c) => c.id === conv.id)
      if (!item || item.unread === 0) return prev
      return prev.map((c) => (c.id === conv.id ? { ...c, unread: 0 } : c))
    })
  }

  return (
    <>
      <style>{`
        @media (max-width: 767px) {
          .msg-back-btn { display: flex !important; }
          .msg-panel-left { width: 100% !important; min-width: 100% !important; border-right: none !important; }
          .msg-panel-right { position: fixed !important; inset: 0 !important; z-index: 300 !important; transform: translateX(100%) !important; transition: transform 0.28s cubic-bezier(0.4,0,0.2,1) !important; }
          .msg-panel-right.open { transform: translateX(0) !important; }
        }
      `}</style>

      <div
        style={{
          height: 'calc(100vh - 100px)',
          display: 'flex',
          gap: 0,
          borderRadius: 20,
          overflow: 'hidden',
          border: '1px solid var(--vp-border)',
          background: '#fff',
          boxShadow: '0 4px 32px rgba(0,0,0,0.06)',
        }}
      >
        <ConversationSidebar
          search={search}
          setSearch={setSearch}
          totalUnread={totalUnread}
          conversations={sorted}
          activeId={active?.id}
          pinnedIds={pinnedIds}
          onSelectConv={handleSelectConv}
          myName={myName}
          myAvatar={myAvatar}
        />

        <div
          className={`msg-panel-right${mobilePanelOpen ? ' open' : ''}`}
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            background: '#fff',
          }}
        >
          {active ? (
            <MessageThread
              conv={active}
              myProfileId={myProfileId}
              onBack={() => setMobilePanelOpen(false)}
              onPinToggle={handlePinToggle}
              onDelete={handleDelete}
              onClear={handleClear}
              isPinned={pinnedIds.includes(active.id)}
              onReadMessages={(convId) => {
                setLocalConvs((prev) => {
                  const item = prev.find((c) => c.id === convId)
                  if (!item || item.unread === 0) return prev
                  return prev.map((c) => (c.id === convId ? { ...c, unread: 0 } : c))
                })
              }}
              onMessageSent={(convId, bodyText, createdAt) => {
                setLocalConvs((prev) =>
                  prev.map((c) =>
                    c.id === convId
                      ? {
                          ...c,
                          unread: 0,
                          last_message_at: createdAt,
                          lastMessage: {
                            body: bodyText,
                            created_at: createdAt,
                            isMine: true,
                          },
                        }
                      : c
                  )
                )
              }}
            />
          ) : (
            <EmptyThreadView />
          )}
        </div>
      </div>

      <ConfirmActionModal modalState={confirmModal} />
    </>
  )
}
