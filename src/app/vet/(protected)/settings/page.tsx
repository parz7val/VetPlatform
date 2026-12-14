import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Settings, Calendar, Shield, User } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'

export const metadata = { title: 'Configuración' }

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/auth/login')

  return (
    <div className="max-w-2xl">
      {/* Header */}
      <PageHeader
        title="Configuración"
        icon={<Settings size={22} />}
        subtitle="Administra tu perfil profesional, horarios y seguridad."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/vet/profile"
          className="bg-white rounded-2xl border p-5 flex items-start gap-4 transition hover:border-[var(--vp-coral)] hover:shadow-sm"
          style={{ borderColor: 'var(--vp-border)', textDecoration: 'none' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
            <User size={18} strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)', margin: 0 }}>Datos de perfil</h3>
            <p className="text-xs mt-1" style={{ color: 'var(--vp-muted)', margin: 0 }}>
              Edita tu nombre, teléfono, foto de avatar y ubicación de emergencias.
            </p>
          </div>
        </Link>

        <Link href="/vet/appointments/schedule"
          className="bg-white rounded-2xl border p-5 flex items-start gap-4 transition hover:border-[var(--vp-coral)] hover:shadow-sm"
          style={{ borderColor: 'var(--vp-border)', textDecoration: 'none' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: '#ecfeff', color: '#0891b2' }}>
            <Calendar size={18} strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)', margin: 0 }}>Horarios de disponibilidad</h3>
            <p className="text-xs mt-1" style={{ color: 'var(--vp-muted)', margin: 0 }}>
              Configura tus bloques horarios semanales para recibir citas programadas.
            </p>
          </div>
        </Link>

        <Link href="/vet/support"
          className="bg-white rounded-2xl border p-5 flex items-start gap-4 transition hover:border-[var(--vp-coral)] hover:shadow-sm"
          style={{ borderColor: 'var(--vp-border)', textDecoration: 'none' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: '#fff8e6', color: '#b07800' }}>
            <Shield size={18} strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)', margin: 0 }}>Soporte</h3>
            <p className="text-xs mt-1" style={{ color: 'var(--vp-muted)', margin: 0 }}>
              Contacta con el equipo de soporte técnico y ayuda de VetPlatform.
            </p>
          </div>
        </Link>
      </div>
    </div>
  )
}
