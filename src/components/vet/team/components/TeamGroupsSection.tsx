'use client'

import React from 'react'
import { Users, Plus, Trash2, MessageCircle } from 'lucide-react'
import type { VetGroup, ColleagueProfile } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface TeamGroupsSectionProps {
  groups: VetGroup[]
  colleagues: ColleagueProfile[]
  onOpenCreateGroup: () => void
  onDeleteGroup: (group: VetGroup) => void
  onGroupChat: (group: VetGroup) => void
}

export function TeamGroupsSection({
  groups,
  colleagues,
  onOpenCreateGroup,
  onDeleteGroup,
  onGroupChat,
}: TeamGroupsSectionProps) {
  return (
    <div style={{ borderTop: '1.5px solid var(--vp-border)', paddingTop: 24, marginTop: 12 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div>
          <h3
            style={{
              fontFamily: 'var(--vp-font-display)',
              fontSize: 16.5,
              fontWeight: 800,
              color: 'var(--vp-ink)',
              margin: 0,
            }}
          >
            Grupos de trabajo
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--vp-muted)' }}>
            Organiza a tu equipo en grupos específicos para coordinar turnos o especialidades.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateGroup}
          style={{
            padding: '8px 16px',
            borderRadius: 10,
            border: 'none',
            background: 'var(--vp-coral)',
            color: '#fff',
            fontWeight: 700,
            fontSize: 12.5,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: 'var(--vp-font-body)',
            transition: 'background 0.2s',
            boxShadow: '0 2px 6px rgba(238,114,109,0.2)',
          }}
        >
          <Plus size={14} /> Crear grupo
        </button>
      </div>

      {groups.length === 0 ? (
        <div
          style={{
            border: '2.5px dashed var(--vp-border)',
            borderRadius: 18,
            padding: '36px 20px',
            textAlign: 'center',
            background: 'rgba(0,0,0,0.01)',
          }}
        >
          <Users
            size={28}
            style={{ color: 'var(--vp-muted)', marginBottom: 10, opacity: 0.6 }}
            strokeWidth={1.5}
          />
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--vp-muted)', lineHeight: 1.5 }}>
            No has creado ningún grupo todavía. Agrupa a tus compañeros para coordinar turnos o cirugías.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 16,
          }}
        >
          {groups.map((g) => {
            const groupColleagues = colleagues.filter((c) => g.memberIds.includes(c.id))
            return (
              <div
                key={g.id}
                style={{
                  background: '#fff',
                  border: '1.5px solid var(--vp-border)',
                  borderRadius: 18,
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <div>
                    <h4
                      style={{
                        margin: 0,
                        fontSize: 14,
                        fontWeight: 700,
                        color: 'var(--vp-ink)',
                      }}
                    >
                      {g.name}
                    </h4>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--vp-muted)' }}>
                      {g.memberIds.length} {g.memberIds.length === 1 ? 'miembro' : 'miembros'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGroup(g)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      color: 'var(--vp-muted)',
                      padding: 4,
                      display: 'flex',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#dc3545')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--vp-muted)')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 'auto',
                    paddingTop: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', marginLeft: 6 }}>
                    {groupColleagues.slice(0, 4).map((c, idx) => (
                      <div
                        key={c.id}
                        style={{
                          marginLeft: idx > 0 ? -10 : 0,
                          zIndex: 5 - idx,
                          position: 'relative',
                        }}
                        title={c.full_name}
                      >
                        <TeamAvatar name={c.full_name} avatarUrl={c.avatar_url} size={28} />
                      </div>
                    ))}
                    {groupColleagues.length > 4 && (
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 28 * 0.28,
                          background: 'var(--vp-surface)',
                          border: '1.5px solid var(--vp-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 10,
                          fontWeight: 700,
                          color: 'var(--vp-muted)',
                          marginLeft: -10,
                          zIndex: 1,
                        }}
                      >
                        +{groupColleagues.length - 4}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onGroupChat(g)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: '1.5px solid var(--vp-border)',
                      background: 'transparent',
                      color: 'var(--vp-ink)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontFamily: 'var(--vp-font-body)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--vp-coral)'
                      e.currentTarget.style.color = 'var(--vp-coral)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--vp-border)'
                      e.currentTarget.style.color = 'var(--vp-ink)'
                    }}
                  >
                    <MessageCircle size={12} /> Mensaje
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
