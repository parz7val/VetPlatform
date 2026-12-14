// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import TeamClientPage from '../TeamClientPage'
import type { ColleagueProfile, CurrentUserProfile } from '../types'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}))

vi.mock('@/hooks/useGlobalPresence', () => ({
  useGlobalPresence: () => new Set(['colleague-1']),
}))

vi.mock('@/app/actions/team', () => ({
  searchVeterinariansAction: vi.fn().mockResolvedValue({ success: true, data: [] }),
  connectVeterinarianAction: vi.fn().mockResolvedValue({ success: true }),
  startColleagueChatAction: vi.fn().mockResolvedValue({ success: true, conversationId: 'conv-123' }),
}))

const mockCurrentUser: CurrentUserProfile = {
  id: 'current-user-id',
  user_id: 'auth-user-id',
  full_name: 'Dr. Alejandro Soto',
  email: 'alejandro@example.com',
  avatar_url: null,
  role: 'veterinarian',
  specialty: 'Medicina Felina',
}

const mockColleagues: ColleagueProfile[] = [
  {
    id: 'colleague-1',
    full_name: 'Dra. María Gómez',
    email: 'maria@example.com',
    avatar_url: null,
    role: 'veterinarian',
    gender: 'female',
    specialty: 'Cirugía General',
    isColleague: true,
  },
]

describe('TeamClientPage (Modularized Component)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('renders title, tabs, and current user profile card', () => {
    render(
      <TeamClientPage
        initialColleagues={mockColleagues}
        currentUser={mockCurrentUser}
        unreadCounts={{ 'colleague-1': 2 }}
      />
    )

    expect(screen.getByRole('heading', { name: 'Equipo', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Directorio/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Buscar Veterinarios/i })).toBeInTheDocument()
    expect(screen.getByText('Dr. Alejandro Soto')).toBeInTheDocument()
    expect(screen.getByText('Medicina Felina')).toBeInTheDocument()
  })

  it('renders colleagues list in directory view', () => {
    render(
      <TeamClientPage
        initialColleagues={mockColleagues}
        currentUser={mockCurrentUser}
        unreadCounts={{ 'colleague-1': 2 }}
      />
    )

    expect(screen.getByText('Dra. María Gómez')).toBeInTheDocument()
    expect(screen.getByText('Cirugía General')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('switches to search tab and displays empty search message', () => {
    render(
      <TeamClientPage
        initialColleagues={mockColleagues}
        currentUser={mockCurrentUser}
      />
    )

    const searchTabBtn = screen.getByRole('button', { name: /Buscar Veterinarios/i })
    fireEvent.click(searchTabBtn)

    expect(screen.getByPlaceholderText('Busca veterinarios por nombre…')).toBeInTheDocument()
    expect(
      screen.getByText('Escribe un nombre para buscar veterinarios en la plataforma')
    ).toBeInTheDocument()
  })

  it('opens and closes group creation modal', () => {
    render(
      <TeamClientPage
        initialColleagues={mockColleagues}
        currentUser={mockCurrentUser}
      />
    )

    const createGroupBtn = screen.getByRole('button', { name: /Crear grupo/i })
    fireEvent.click(createGroupBtn)

    expect(screen.getByText('Crear grupo de trabajo')).toBeInTheDocument()

    const cancelBtn = screen.getByRole('button', { name: /Cancelar/i })
    fireEvent.click(cancelBtn)

    expect(screen.queryByText('Crear grupo de trabajo')).not.toBeInTheDocument()
  })
})
