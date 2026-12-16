'use client'

import React from 'react'
import { ArrowLeft, PhoneOff, Save, Minimize2, Maximize2, MoreVertical, Wifi, Mic, Stethoscope, FileEdit, Pill } from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'
import { StatusBadge } from './StatusBadge'
import type { TabId, WorkspaceAppointment } from '../types'

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'ia',         label: 'IA',          icon: Mic },
  { id: 'transcript', label: 'Transcript',  icon: Stethoscope },
  { id: 'informe',    label: 'Informe',     icon: FileEdit },
  { id: 'receta',     label: 'Receta',      icon: Pill },
]

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const parts: string[] = []
  if (h > 0) parts.push(h.toString().padStart(2, '0'))
  parts.push(m.toString().padStart(2, '0'))
  parts.push(s.toString().padStart(2, '0'))
  return parts.join(':')
}

interface WorkspaceHeaderProps {
  appointment: WorkspaceAppointment
  isMobile: boolean
  isTablet: boolean
  timer: number
  ping: number | null
  callError: string | null
  isPiP: boolean
  onTogglePiP: () => void
  showFinalizarConsulta: boolean
  onFinalizarConsulta: () => void
  onGuardarYFinalizar: () => void
  activeTab: TabId
  onSelectTab: (tab: TabId) => void
  prescriptionsCount: number
  showMobileMenu: boolean
  onToggleMobileMenu: () => void
  mobileMenuRef: React.RefObject<HTMLDivElement | null>
}

export function WorkspaceHeader({
  appointment,
  isMobile,
  isTablet,
  timer,
  ping,
  callError,
  isPiP,
  onTogglePiP,
  showFinalizarConsulta,
  onFinalizarConsulta,
  onGuardarYFinalizar,
  activeTab,
  onSelectTab,
  prescriptionsCount,
  showMobileMenu,
  onToggleMobileMenu,
  mobileMenuRef,
}: WorkspaceHeaderProps) {
  const pingColor = ping !== null ? (ping > 200 ? '#ef4444' : ping > 100 ? '#f59e0b' : '#10b981') : undefined

  if (!isMobile) {
    return (
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: isTablet ? '12px 16px' : '14px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0, gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isTablet ? 10 : 20, minWidth: 0, flexShrink: 1 }}>
          <button onClick={() => window.close()} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748b', fontSize: 13, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}>
            <ArrowLeft size={16} /> {isTablet ? '' : 'Volver a citas'}
          </button>
          <div style={{ width: 1, height: 20, background: '#e2e8f0', flexShrink: 0 }} />
          <h1 style={{ fontSize: isTablet ? 14 : 17, color: 'var(--vp-ink)', margin: 0, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Consulta por videollamada
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <StatusBadge callError={callError} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                {formatDuration(timer)}
              </span>
              {ping !== null && (
                <span style={{ color: pingColor, display: 'flex', alignItems: 'center' }}>
                  <Wifi size={16} />
                </span>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            onClick={onTogglePiP}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: isTablet ? '6px 10px' : '7px 14px', background: isPiP ? '#e2e8f0' : '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            {isPiP ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
            {!isTablet && (isPiP ? 'Restaurar' : 'PiP')}
          </button>
          {showFinalizarConsulta && (
            <button onClick={onFinalizarConsulta} style={{ padding: isTablet ? '6px 10px' : '7px 14px', border: '1px solid #fca5a5', background: '#fff', color: '#ef4444', borderRadius: 8, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <PhoneOff size={15} /> {!isTablet && 'Finalizar'}
            </button>
          )}
          <button onClick={onGuardarYFinalizar} style={{ padding: isTablet ? '6px 10px' : '7px 14px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <Save size={15} /> {!isTablet && 'Guardar y finalizar'}
          </button>
        </div>
      </header>
    )
  }

  return (
    <>
      <header style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', gap: 8 }}>
          <button onClick={() => window.close()} style={{ display: 'flex', alignItems: 'center', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}>
            <ArrowLeft size={20} />
          </button>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
            <PetAvatar photoUrl={appointment.pets?.photo_url ?? null} species={appointment.pets?.species ?? ''} size={28} />
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.pets?.name}
            </span>
            <StatusBadge callError={callError} compact />
          </div>
          <div style={{ position: 'relative' }} ref={mobileMenuRef}>
            <button
              onClick={onToggleMobileMenu}
              style={{ display: 'flex', alignItems: 'center', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}
            >
              <MoreVertical size={20} />
            </button>
            {showMobileMenu && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 50,
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)', padding: 8, minWidth: 180
              }}>
                <div style={{ padding: '8px 12px', fontSize: 12, color: '#94a3b8', fontWeight: 600, letterSpacing: 0.5 }}>DURACIÓN</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px' }}>
                  <div style={{ fontSize: 15, color: 'var(--vp-ink)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatDuration(timer)}</div>
                  {ping !== null && (
                    <span style={{ color: pingColor, display: 'flex', alignItems: 'center' }}>
                      <Wifi size={16} />
                    </span>
                  )}
                </div>
                <div style={{ height: 1, background: '#f1f5f9', margin: '8px 0' }} />
                <button
                  onClick={() => { onTogglePiP(); onToggleMobileMenu() }}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 12px', background: 'none', border: 'none', fontSize: 14, fontWeight: 600, color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, borderRadius: 8 }}
                >
                  {isPiP ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
                  {isPiP ? 'Restaurar video' : 'PiP'}
                </button>
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 16px 10px', gap: 12 }}>
          <div style={{ fontSize: 12, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {appointment.pets?.species} • {appointment.pets?.breed} • {appointment.pets?.weight ? `${appointment.pets.weight} kg` : '—'}
          </div>
          <button
            onClick={() => window.open(`/vet/pets/${appointment.pet_id}`, '_blank')}
            style={{ fontSize: 12, fontWeight: 600, color: 'var(--vp-brand)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4 }}
          >
            Ver ficha →
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
        {TABS.map(tab => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 3, padding: '10px 4px', background: 'none', border: 'none', cursor: 'pointer',
                borderBottom: isActive ? '2px solid var(--vp-brand)' : '2px solid transparent',
                color: isActive ? 'var(--vp-brand)' : '#94a3b8',
                transition: 'color 0.15s',
                position: 'relative'
              }}
            >
              <Icon size={18} />
              <span style={{ fontSize: 10, fontWeight: 600 }}>{tab.label}</span>
              {tab.id === 'receta' && prescriptionsCount > 0 && (
                <span style={{
                  position: 'absolute', top: 6, right: '20%',
                  width: 14, height: 14, borderRadius: '50%', background: 'var(--vp-brand)',
                  color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {prescriptionsCount}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}
