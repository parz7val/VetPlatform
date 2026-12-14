'use client'

import React, { useState } from 'react'
import { X, Check } from 'lucide-react'
import type { ColleagueProfile } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface CreateGroupModalProps {
  isOpen: boolean
  onClose: () => void
  colleagues: ColleagueProfile[]
  onCreateGroup: (groupName: string, memberIds: string[]) => void
}

export function CreateGroupModal({
  isOpen,
  onClose,
  colleagues,
  onCreateGroup,
}: CreateGroupModalProps) {
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])

  if (!isOpen) return null

  const handleClose = () => {
    setNewGroupName('')
    setSelectedMemberIds([])
    onClose()
  }

  const handleCreate = () => {
    if (!newGroupName.trim()) {
      alert('Por favor ingresa un nombre para el grupo.')
      return
    }
    if (selectedMemberIds.length === 0) {
      alert('Selecciona al menos un miembro para el grupo.')
      return
    }
    onCreateGroup(newGroupName.trim(), selectedMemberIds)
    handleClose()
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={handleClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 900,
          background: 'rgba(0,0,0,0.45)',
          backdropFilter: 'blur(4px)',
          animation: 'vp-fade-in 0.18s ease',
        }}
      />

      {/* Modal */}
      <div
        style={{
          position: 'fixed',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 901,
          width: 'calc(100% - 32px)',
          maxWidth: 440,
          background: '#fff',
          borderRadius: 24,
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
          overflow: 'hidden',
          animation: 'vp-slide-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
          padding: 24,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: 16.5,
              fontWeight: 800,
              color: 'var(--vp-ink)',
              fontFamily: 'var(--vp-font-display)',
            }}
          >
            Crear grupo de trabajo
          </h3>
          <button
            type="button"
            onClick={handleClose}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: 'var(--vp-muted)',
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--vp-ink)',
                display: 'block',
                marginBottom: 6,
              }}
            >
              Nombre del grupo
            </label>
            <input
              type="text"
              placeholder="Ej. Urgencias Sábados, Cirugía..."
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1.5px solid var(--vp-border)',
                outline: 'none',
                fontSize: 13,
                color: 'var(--vp-ink)',
                fontFamily: 'var(--vp-font-body)',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--vp-ink)',
                display: 'block',
                marginBottom: 6,
              }}
            >
              Seleccionar miembros ({selectedMemberIds.length})
            </label>
            <div
              style={{
                maxHeight: 180,
                overflowY: 'auto',
                border: '1.5px solid var(--vp-border)',
                borderRadius: 10,
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              {colleagues.length === 0 ? (
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--vp-muted)',
                    margin: '8px 0',
                    textAlign: 'center',
                  }}
                >
                  No tienes colegas conectados para agregar al grupo.
                </p>
              ) : (
                colleagues.map((c) => {
                  const isChecked = selectedMemberIds.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: 6,
                        borderRadius: 8,
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                        background: isChecked ? 'rgba(238,114,109,0.04)' : 'transparent',
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = 'var(--vp-surface)')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = isChecked
                          ? 'rgba(238,114,109,0.04)'
                          : 'transparent')
                      }
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setSelectedMemberIds((prev) =>
                            isChecked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }}
                        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }}
                      />
                      <div
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 5,
                          border: isChecked
                            ? '1.5px solid var(--vp-brand)'
                            : '1.5px solid var(--vp-border)',
                          background: isChecked ? 'var(--vp-brand)' : '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.2s ease',
                          flexShrink: 0,
                        }}
                      >
                        <Check
                          size={12}
                          strokeWidth={3.5}
                          color="#fff"
                          style={{
                            opacity: isChecked ? 1 : 0,
                            transform: isChecked ? 'scale(1)' : 'scale(0.5)',
                            transition: 'all 0.2s',
                          }}
                        />
                      </div>
                      <TeamAvatar name={c.full_name} avatarUrl={c.avatar_url} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 12.5,
                            fontWeight: 650,
                            color: 'var(--vp-ink)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.full_name}
                        </p>
                      </div>
                    </label>
                  )
                })
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              onClick={handleClose}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: 12,
                border: '1.5px solid var(--vp-border)',
                background: '#fff',
                color: 'var(--vp-ink)',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                fontFamily: 'var(--vp-font-body)',
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleCreate}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: 12,
                border: 'none',
                background: 'var(--vp-coral)',
                color: '#fff',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                fontFamily: 'var(--vp-font-body)',
              }}
            >
              Crear grupo
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
