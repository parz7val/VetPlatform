'use client'

import { Users, ChevronRight } from 'lucide-react'
import type { ColleagueProfile, CurrentUserProfile, VetGroup } from '../types'
import { ColleagueCard } from './ColleagueCard'
import { TeamGroupsSection } from './TeamGroupsSection'
import { InviteColleagueCard } from './InviteColleagueCard'
import { CurrentUserCard } from './CurrentUserCard'

export interface TeamDirectoryViewProps {
  colleagues: ColleagueProfile[]
  currentUser?: CurrentUserProfile | null
  unreadCounts: Record<string, number>
  onlineProfileIds: Set<string>
  generatingInvite: boolean
  copiedInvite: boolean
  onCopyInviteLink: () => void
  onAddToast: (msg: string, type?: 'success' | 'error') => void
  onChat: (id: string) => void
  chattingId: string | null
  onSwitchToSearch: () => void
  groups: VetGroup[]
  onOpenCreateGroup: () => void
  onDeleteGroup: (group: VetGroup) => void
  onGroupChat: (group: VetGroup) => void
}

export function TeamDirectoryView({
  colleagues,
  currentUser,
  unreadCounts,
  onlineProfileIds,
  generatingInvite,
  copiedInvite,
  onCopyInviteLink,
  onAddToast,
  onChat,
  chattingId,
  onSwitchToSearch,
  groups,
  onOpenCreateGroup,
  onDeleteGroup,
  onGroupChat,
}: TeamDirectoryViewProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Invite card */}
      <InviteColleagueCard
        generating={generatingInvite}
        copied={copiedInvite}
        onCopyLink={onCopyInviteLink}
      />

      {/* Tu Perfil Section */}
      <p
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: 'var(--vp-muted)',
          textTransform: 'uppercase',
          letterSpacing: '.06em',
          margin: '0 0 10px',
        }}
      >
        Tu perfil
      </p>
      {currentUser && (
        <CurrentUserCard
          currentUser={currentUser}
          onNotesChat={() => onAddToast('Este es tu propio chat de notas', 'success')}
        />
      )}

      {/* Tus Compañeros Section */}
      <p
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: 'var(--vp-muted)',
          textTransform: 'uppercase',
          letterSpacing: '.06em',
          margin: '0 0 10px',
        }}
      >
        Tus compañeros
      </p>
      {colleagues.length === 0 ? (
        <div
          style={{
            border: '2px dashed var(--vp-border)',
            borderRadius: 20,
            padding: '40px 20px',
            textAlign: 'center',
            background: 'var(--vp-surface)',
            marginBottom: 24,
          }}
        >
          <Users
            size={32}
            style={{ color: 'var(--vp-muted)', marginBottom: 10 }}
            strokeWidth={1.5}
          />
          <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-muted)' }}>
            No tienes colegas en tu equipo aún. Invita compañeros usando el enlace superior.
          </p>
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
              gap: 16,
              marginBottom: 20,
            }}
          >
            {colleagues.map((c) => (
              <ColleagueCard
                key={c.id}
                colleague={c}
                isOnline={onlineProfileIds.has(c.id)}
                unreadCount={unreadCounts[c.id]}
                isChatting={chattingId === c.id}
                onChat={onChat}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
            <button
              type="button"
              onClick={onSwitchToSearch}
              style={{
                padding: '8px 16px',
                borderRadius: 12,
                border: '1.5px solid var(--vp-border)',
                background: 'transparent',
                color: 'var(--vp-ink)',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: 'var(--vp-font-body)',
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--vp-surface)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
              }}
            >
              <Users size={14} /> Ver todo el equipo <ChevronRight size={13} />
            </button>
          </div>
        </>
      )}

      {/* Work Groups Section */}
      <TeamGroupsSection
        groups={groups}
        colleagues={colleagues}
        onOpenCreateGroup={onOpenCreateGroup}
        onDeleteGroup={onDeleteGroup}
        onGroupChat={onGroupChat}
      />
    </div>
  )
}
