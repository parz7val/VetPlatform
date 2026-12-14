// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import VetMessengerLayout from '../VetMessengerLayout'
import type { ConvItem } from '../types'

vi.mock('@/hooks/useConversationRealtime', () => ({
  useConversationRealtime: vi.fn(),
}))

vi.mock('@/app/actions/conversations', () => ({
  getConversationMessagesAction: vi.fn().mockResolvedValue({ messages: [] }),
  getPetDocumentSignedUrlAction: vi.fn().mockResolvedValue({ success: true, signedUrl: 'https://example.com/doc.pdf' }),
}))

const mockConversations: ConvItem[] = [
  {
    id: 'conv-1',
    subject: 'Consulta de Max',
    status: 'open',
    last_message_at: '2026-09-20T12:00:00Z',
    otherName: 'Juan Pérez',
    otherAvatar: null,
    otherId: 'owner-1',
    otherRole: 'owner',
    otherGender: 'male',
    petName: 'Max',
    unread: 2,
    lastMessage: {
      body: '¿A qué hora es la cita de Max?',
      created_at: '2026-09-20T12:00:00Z',
      isMine: false,
    },
  },
  {
    id: 'conv-2',
    subject: 'Consulta de Luna',
    status: 'open',
    last_message_at: '2026-09-19T15:30:00Z',
    otherName: 'Dra. María Gómez',
    otherAvatar: null,
    otherId: 'vet-2',
    otherRole: 'veterinarian',
    otherGender: 'female',
    petName: 'Luna',
    unread: 0,
    lastMessage: {
      body: 'Te comparto el informe ecográfico',
      created_at: '2026-09-19T15:30:00Z',
      isMine: false,
    },
  },
]

describe('VetMessengerLayout (Modularized)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  it('renders sidebar with conversation list and empty thread view initially', () => {
    render(
      <VetMessengerLayout
        myProfileId="my-profile-id"
        myName="Dr. Test"
        myAvatar={null}
        conversations={mockConversations}
      />
    )

    expect(screen.getByText('Mensajes')).toBeDefined()
    expect(screen.getByText('Juan Pérez')).toBeDefined()
    expect(screen.getByText('Dra. María Gómez')).toBeDefined()
    expect(screen.getByText('Tus mensajes')).toBeDefined()
  })

  it('filters conversations when typing in the search box', () => {
    render(
      <VetMessengerLayout
        myProfileId="my-profile-id"
        myName="Dr. Test"
        myAvatar={null}
        conversations={mockConversations}
      />
    )

    const searchInput = screen.getByPlaceholderText('Buscar conversación…')
    fireEvent.change(searchInput, { target: { value: 'María' } })

    expect(screen.getByText('Dra. María Gómez')).toBeDefined()
    expect(screen.queryByText('Juan Pérez')).toBeNull()
  })

  it('selects a conversation and opens the message thread', async () => {
    render(
      <VetMessengerLayout
        myProfileId="my-profile-id"
        myName="Dr. Test"
        myAvatar={null}
        conversations={mockConversations}
      />
    )

    const juanItem = screen.getByText('Juan Pérez')
    fireEvent.click(juanItem)

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Escribe un mensaje…')).toBeDefined()
      expect(screen.getByText('Tutor · VetPlatform')).toBeDefined()
    })
  })

  it('auto-selects conversation when initialSelectedId is provided', async () => {
    render(
      <VetMessengerLayout
        myProfileId="my-profile-id"
        myName="Dr. Test"
        myAvatar={null}
        conversations={mockConversations}
        initialSelectedId="conv-2"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Veterinaria · VetPlatform')).toBeDefined()
      expect(screen.getByPlaceholderText('Escribe un mensaje…')).toBeDefined()
    })
  })
})
