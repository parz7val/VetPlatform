'use client'

import React from 'react'
import {
  X,
  UserCheck,
  Stethoscope,
  Mail,
  Shield,
  Loader2,
  UserPlus,
  MessageCircle,
} from 'lucide-react'
import type { ColleagueProfile } from '../types'
import { getRoleLabel } from '../types'
import { TeamAvatar } from './TeamAvatar'

export interface ProfileModalProps {
  vet: ColleagueProfile
  onClose: () => void
  onConnect: (id: string) => void
  onChat: (id: string) => void
  connectingId: string | null
  chattingId: string | null
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          flexShrink: 0,
          background: 'var(--vp-surface)',
          color: 'var(--vp-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid var(--vp-border)',
        }}
      >
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <p
          style={{
            margin: 0,
            fontSize: 10.5,
            color: 'var(--vp-muted)',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '.04em',
          }}
        >
          {label}
        </p>
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: 'var(--vp-ink)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontWeight: 500,
          }}
        >
          {value}
        </p>
      </div>
    </div>
  )
}

export function ProfileModal({
  vet,
  onClose,
  onConnect,
  onChat,
  connectingId,
  chattingId,
}: ProfileModalProps) {
  const isConnecting = connectingId === vet.id
  const isChatting = chattingId === vet.id

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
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
          maxWidth: 420,
          background: '#fff',
          borderRadius: 24,
          boxShadow: '0 24px 80px rgba(0,0,0,0.2)',
          overflow: 'hidden',
          animation: 'vp-slide-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        {/* Header Section */}
        <div
          style={{
            padding: '24px 24px 20px',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            borderBottom: '1px solid var(--vp-border)',
            background: '#ffffff',
          }}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: 'none',
              background: 'var(--vp-surface)',
              color: 'var(--vp-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.2s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-border)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--vp-surface)')}
          >
            <X size={16} />
          </button>

          {/* Avatar */}
          <TeamAvatar name={vet.full_name} avatarUrl={vet.avatar_url} size={64} />

          {/* Title and Role */}
          <div style={{ flex: 1, minWidth: 0, paddingRight: 24 }}>
            <h2
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 800,
                color: 'var(--vp-ink)',
                fontFamily: 'var(--vp-font-display)',
                lineHeight: 1.25,
              }}
            >
              {vet.full_name}
            </h2>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 4,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--vp-coral)', fontWeight: 600 }}>
                {getRoleLabel(vet.role, vet.gender)}
              </span>
              {vet.isColleague && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#dcfce7',
                    color: '#15803d',
                  }}
                >
                  <UserCheck size={10} /> Colega
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '20px 24px 24px' }}>
          {/* Info rows */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              marginBottom: 20,
            }}
          >
            {vet.specialty && (
              <InfoRow
                icon={<Stethoscope size={14} />}
                label="Especialidad"
                value={vet.specialty}
              />
            )}
            <InfoRow icon={<Mail size={14} />} label="Correo" value={vet.email} />
            <InfoRow
              icon={<Shield size={14} />}
              label="Rol"
              value={getRoleLabel(vet.role, vet.gender)}
            />
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 10 }}>
            {!vet.isColleague && (
              <button
                type="button"
                onClick={() => onConnect(vet.id)}
                disabled={isConnecting}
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
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: isConnecting ? 0.7 : 1,
                  fontFamily: 'var(--vp-font-body)',
                }}
              >
                {isConnecting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <UserPlus size={14} />
                )}
                {isConnecting ? 'Conectando…' : 'Conectar'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onChat(vet.id)}
              disabled={isChatting}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: 12,
                border: '1.5px solid var(--vp-border)',
                background: '#fff',
                color: 'var(--vp-ink)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: isChatting ? 0.7 : 1,
                fontFamily: 'var(--vp-font-body)',
              }}
            >
              {isChatting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <MessageCircle size={14} />
              )}
              {isChatting ? 'Abriendo…' : 'Mensaje'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
