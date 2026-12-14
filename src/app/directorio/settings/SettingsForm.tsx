'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { updateDirectorySettingsAction } from '@/app/actions/directory'
import { Bell, Mail, Shield, Check, Save } from 'lucide-react'

interface VetOption {
  id: string
  full_name: string
  avatar_url: string | null
  email: string
  clinics: string
}

interface SettingsFormProps {
  initialProfile: {
    id: string
    primary_vet_id: string | null
    notification_preferences: any
  }
  vets: VetOption[]
  userId: string
}

export default function SettingsForm({ initialProfile, vets }: SettingsFormProps) {
  const router = useRouter()
  const [selectedVetId, setSelectedVetId] = useState<string | null>(initialProfile.primary_vet_id)
  
  const prefs = (initialProfile.notification_preferences as Record<string, any>) || {}
  const [emailNotif, setEmailNotif] = useState(prefs.email !== false)
  const [inAppNotif, setInAppNotif] = useState(prefs.in_app !== false)
  
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setSaving(true)
    setSuccess(false)
    setError(null)

    try {
      const res = await updateDirectorySettingsAction({
        primaryVetId: selectedVetId,
        notificationPreferences: {
          email: emailNotif,
          in_app: inAppNotif,
        },
      })

      if (!res.success) throw new Error(res.error || 'Error al guardar los cambios')

      setSuccess(true)
      router.refresh()
      setTimeout(() => setSuccess(false), 3000)
    } catch (err: any) {
      console.error('Error updating settings:', err)
      setError(err.message || 'Error al guardar los cambios')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Title */}
      <div>
        <h2 className="vp-h2" style={{ margin: '0 0 6px', color: 'var(--vp-ink)' }}>Configuración de Directorio</h2>
        <p style={{ color: 'var(--vp-muted)', font: 'var(--vp-text-sm)', margin: 0 }}>
          Personaliza tu experiencia de atención y notificaciones en VetPlatform.
        </p>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 'var(--vp-r-md)', color: '#b91c1c', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* Notifications Card */}
      <div className="vp-card" style={{ background: 'var(--vp-white)', borderRadius: 'var(--vp-r-md)', border: 'var(--vp-border-width) solid var(--vp-border)', padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--vp-border)', paddingBottom: 12 }}>
          <Bell size={18} style={{ color: 'var(--vp-coral)' }} />
          <h3 className="vp-h3" style={{ margin: 0, fontSize: 14.5 }}>Preferencias de Notificación</h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Email toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--vp-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-muted)' }}>
                <Mail size={16} />
              </div>
              <div>
                <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block' }}>Notificaciones por Correo</span>
                <span style={{ fontSize: 11, color: 'var(--vp-muted)' }}>Alertas de confirmaciones y recetas en tu bandeja</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEmailNotif(!emailNotif)}
              style={{
                width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
                background: emailNotif ? 'var(--vp-coral)' : '#e5e7eb',
                position: 'relative', transition: 'background .2s',
              }}
            >
              <span style={{
                position: 'absolute', top: 3, left: 3, width: 18, height: 18,
                background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,.15)',
                transition: 'transform .2s',
                transform: emailNotif ? 'translateX(20px)' : 'translateX(0)',
              }} />
            </button>
          </div>

          {/* In-App toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--vp-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-muted)' }}>
                <Bell size={16} />
              </div>
              <div>
                <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block' }}>Notificaciones In-App</span>
                <span style={{ fontSize: 11, color: 'var(--vp-muted)' }}>Alertas en tiempo real y campana de la plataforma</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInAppNotif(!inAppNotif)}
              style={{
                width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
                background: inAppNotif ? 'var(--vp-coral)' : '#e5e7eb',
                position: 'relative', transition: 'background .2s',
              }}
            >
              <span style={{
                position: 'absolute', top: 3, left: 3, width: 18, height: 18,
                background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,.15)',
                transition: 'transform .2s',
                transform: inAppNotif ? 'translateX(20px)' : 'translateX(0)',
              }} />
            </button>
          </div>
        </div>
      </div>

      {/* Primary Vet Card */}
      <div className="vp-card" style={{ background: 'var(--vp-white)', borderRadius: 'var(--vp-r-md)', border: 'var(--vp-border-width) solid var(--vp-border)', padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--vp-border)', paddingBottom: 12 }}>
          <Shield size={18} style={{ color: 'var(--vp-coral)' }} />
          <h3 className="vp-h3" style={{ margin: 0, fontSize: 14.5 }}>Veterinario de cabecera</h3>
        </div>

        <div>
          <p style={{ fontSize: 12.5, color: 'var(--vp-muted)', margin: '0 0 16px', lineHeight: 1.5 }}>
            Elige al veterinario de cabecera que tendrá prioridad para tus citas virtuales y de seguimiento. Puedes cambiarlo en cualquier momento.
          </p>

          {vets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0', border: '1px dashed var(--vp-border)', borderRadius: 'var(--vp-r-md)' }}>
              <p style={{ fontSize: 12.5, color: 'var(--vp-muted)', margin: 0 }}>No hay veterinarios asociados a tus clínicas afiliadas.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {vets.map(vet => {
                const isSelected = selectedVetId === vet.id
                return (
                  <div
                    key={vet.id}
                    onClick={() => setSelectedVetId(isSelected ? null : vet.id)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px 16px', borderRadius: 'var(--vp-r-md)',
                      border: isSelected ? '1.5px solid var(--vp-coral)' : '1px solid var(--vp-border)',
                      background: isSelected ? 'var(--vp-coral-soft)' : 'var(--vp-white)',
                      cursor: 'pointer', transition: 'all 0.15s',
                      userSelect: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                      {vet.avatar_url ? (
                        <img src={vet.avatar_url} alt={vet.full_name} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} />
                      ) : (
                        <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--vp-surface)', color: 'var(--vp-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>
                          {vet.full_name[0]?.toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          {vet.full_name}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--vp-muted)', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          {vet.clinics || 'Veterinario independiente'}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Save Button */}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 12 }}>
        <button
          type="button"
          onClick={() => router.push('/directorio')}
          style={{
            padding: '10px 18px', borderRadius: 10, border: '1px solid var(--vp-border)',
            background: 'var(--vp-white)', color: 'var(--vp-muted)', font: 'inherit',
            fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s'
          }}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: '10px 20px', borderRadius: 10, border: 'none',
            background: 'var(--vp-coral)', color: '#fff', font: 'inherit',
            fontSize: 13, fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s',
            display: 'flex', alignItems: 'center', gap: 6,
            opacity: saving ? 0.7 : 1
          }}
        >
          <Save size={14} />
          {saving ? 'Guardando...' : 'Guardar Configuración'}
        </button>
      </div>

      {success && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: '#065f46', color: '#fff', padding: '12px 24px', borderRadius: 100,
          boxShadow: '0 10px 25px rgba(0,0,0,.15)', display: 'flex', alignItems: 'center', gap: 8,
          fontSize: 13, fontWeight: 600, zIndex: 1000
        }}>
          <Check size={14} strokeWidth={3} />
          ¡Configuración guardada correctamente!
        </div>
      )}
    </div>
  )
}
