import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { PawPrint, User } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import BackLink from '@/components/shared/BackLink'
import AppointmentDetailActions from './AppointmentDetailActions'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { formatDate } from '@/lib/utils/date'

const STATUS_CFG = {
  pending:   { label: 'Pendiente',  bg: 'var(--vp-warning)',   color: 'var(--vp-warning-fg)' },
  confirmed: { label: 'Confirmada', bg: 'var(--vp-success)',   color: 'var(--vp-success-fg)' },
  cancelled: { label: 'Cancelada',  bg: 'var(--vp-danger)',    color: 'var(--vp-danger-fg)' },
  completed: { label: 'Completada', bg: 'var(--vp-surface)',   color: 'var(--vp-muted)' },
  expired:   { label: 'No Asistida',bg: '#f3f4f6',             color: '#4b5563' },
}

export default async function AppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
    redirect('/vet/dashboard')
  }

  // Fetch the appointment
  const { data: appt } = await admin.from('appointments')
    .select(`
      *, 
      pets(id, name, species, breed, weight, photo_url),
      profiles!appointments_owner_id_fkey(id, full_name, email, phone, avatar_url)
    `)
    .eq('id', id)
    .single()

  if (!appt) notFound()

  // Security check: must belong to the assigned vet or caller is superadmin
  const isAssignedVet = appt.vet_id === profile.id
  const isSuperadmin = profile.role === 'superadmin'

  if (!isAssignedVet && !isSuperadmin) {
    notFound()
  }

  // Fetch associated invoice
  const { data: invoice } = await admin.from('invoices')
    .select(`
      *,
      payments(*)
    `)
    .eq('appointment_id', id)
    .maybeSingle()

  type ApptWithDetails = typeof appt & {
    pets: any
    profiles: any
  }
  const row = appt as ApptWithDetails
  const pet = Array.isArray(row.pets) ? row.pets[0] : row.pets
  const owner = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles

  // Fetch assigned veterinarian info
  let vetProfile = null
  if (appt.vet_id) {
    const { data: vp } = await admin.from('profiles')
      .select('full_name')
      .eq('id', appt.vet_id)
      .single()
    vetProfile = vp
  }

  const dateStr = formatDate(appt.appointment_date, 'full')
  const timeStr = ((appt.appointment_time as string) || '').slice(0, 5) || 'Por definir'
  const isVirtual = Boolean(appt.is_virtual)
  const modality = (appt.modality as string | null) ?? (isVirtual ? 'virtual' : 'presencial')
  const statusCfg = STATUS_CFG[appt.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending

  return (
    <>
      <style>{`
        .appt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media(max-width: 768px) { .appt-grid { grid-template-columns: 1fr; } }
      `}</style>

      {/* Back button / Breadcrumb */}
      <div style={{ marginBottom: 20 }}>
        <BackLink 
          fallbackHref="/vet/appointments" 
          fallbackLabel="Volver a la agenda" 
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', textDecoration: 'none' }} 
        />
      </div>

      {/* Title & Badges */}
      <PageHeader
        title="Detalle de cita"
        subtitle={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
            <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, padding: '4px 10px', borderRadius: 'var(--vp-r-pill)', background: statusCfg.bg, color: statusCfg.color }}>
              {statusCfg.label}
            </span>
            <span style={{ font: 'var(--vp-text-sm)', fontWeight: 500, padding: '4px 10px', borderRadius: 'var(--vp-r-pill)', background: 'var(--vp-surface)', color: 'var(--vp-ink)' }}>
              {modality === 'virtual' || isVirtual ? 'Videollamada' : 'Presencial'}
            </span>
            {vetProfile && (
              <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)' }}>
                Veterinario: <strong>{vetProfile.full_name}</strong>
              </span>
            )}
          </div>
        }
      />

      <div className="appt-grid" style={{ marginBottom: 20 }}>
        {/* Pet details card */}
        <div style={{ background: 'var(--vp-white)', border: '1.5px solid var(--vp-border)', borderRadius: 14, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--vp-coral-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-coral)' }}>
              <PawPrint size={20} strokeWidth={1.75} />
            </div>
            <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-coral)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Mascota</p>
          </div>
          {pet ? (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
              <Link href={`/vet/pets/${pet.id}?returnTo=/vet/appointments/${id}`} style={{ display: 'block', flexShrink: 0, textDecoration: 'none' }}>
                <div style={{
                  width: 64,
                  height: 64,
                  borderRadius: 12,
                  background: 'var(--vp-coral-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  border: '1.5px solid var(--vp-border)',
                }}>
                  {pet.photo_url ? (
                    <img src={pet.photo_url} alt={pet.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <PetSpeciesSVG species={pet.species} size={36} />
                  )}
                </div>
              </Link>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1 }}>
                <Link href={`/vet/pets/${pet.id}?returnTo=/vet/appointments/${id}`} style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-coral)', textDecoration: 'none', margin: 0, display: 'inline-block', fontWeight: 700 }}>
                  {pet.name}
                </Link>
                <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: 0, textTransform: 'capitalize' }}>
                  Especie: {pet.species}
                </p>
                {pet.breed && <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>Raza: {pet.breed}</p>}
                {pet.weight != null && <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>Peso: {pet.weight} kg</p>}
              </div>
            </div>
          ) : (
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: 0 }}>Sin información</p>
          )}

          {pet && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <Link href={`/vet/pets/${pet.id}?returnTo=/vet/appointments/${id}`} style={{ 
                padding: '6px 14px', 
                border: '1px solid var(--vp-border)', 
                borderRadius: 8, 
                fontSize: 13, 
                fontWeight: 600, 
                color: 'var(--vp-ink)', 
                textDecoration: 'none',
                background: 'var(--vp-white)'
              }}>
                Ver ficha completa
              </Link>
            </div>
          )}
        </div>

        {/* Owner details card */}
        <div style={{ background: 'var(--vp-white)', border: '1.5px solid var(--vp-border)', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--vp-coral-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-coral)' }}>
              <User size={20} strokeWidth={1.75} />
            </div>
            <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-coral)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Tutor</p>
          </div>
          {owner ? (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flex: 1 }}>
              <Link href={`/vet/patients?id=${owner.id}&returnTo=/vet/appointments/${id}`} style={{ display: 'block', flexShrink: 0, textDecoration: 'none' }}>
                <div style={{
                  width: 64,
                  height: 64,
                  borderRadius: 12,
                  background: 'var(--vp-brand-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  border: '1.5px solid var(--vp-border)',
                }}>
                  {owner.avatar_url ? (
                    <img src={owner.avatar_url} alt={owner.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: 24, fontWeight: 'bold', color: 'var(--vp-brand)' }}>
                      {owner.full_name?.[0]?.toUpperCase() || <User size={28} strokeWidth={1.75} />}
                    </span>
                  )}
                </div>
              </Link>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1 }}>
                <Link href={`/vet/patients?id=${owner.id}&returnTo=/vet/appointments/${id}`} style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', textDecoration: 'none', margin: 0, display: 'inline-block', fontWeight: 700 }}>
                  {owner.full_name}
                </Link>
                <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {owner.email}
                </p>
                {owner.phone && (
                  <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>
                    {owner.phone}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: 0, flex: 1 }}>Sin información</p>
          )}
        </div>
      </div>

      {/* Appointment Information */}
      <div style={{ background: 'var(--vp-white)', border: '1.5px solid var(--vp-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
        <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 16px' }}>Detalles de la cita</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
          <div>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 4px' }}>Fecha</p>
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, textTransform: 'capitalize', fontWeight: 600 }}>{dateStr}</p>
          </div>
          <div>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 4px' }}>Hora</p>
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, fontWeight: 600 }}>{timeStr}</p>
          </div>
          {(appt.appointment_type as string | null) && (
            <div>
              <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 4px' }}>Tipo de cita</p>
              <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, textTransform: 'capitalize', fontWeight: 600 }}>
                {appt.appointment_type as string}
              </p>
            </div>
          )}
          <div>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 4px' }}>Duración</p>
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, fontWeight: 600 }}>45 min</p>
          </div>
        </div>

        {(appt.reason as string | null) && (
          <div style={{ marginTop: 24 }}>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 6px' }}>Motivo de la consulta</p>
            <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, lineHeight: 1.6 }}>{appt.reason as string}</p>
          </div>
        )}

        <div style={{ marginTop: 24 }}>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 6px' }}>Notas del tutor (opcionales)</p>
          <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-ink)', margin: 0, lineHeight: 1.6 }}>
            {appt.tutor_notes || appt.notes ? (appt.tutor_notes || appt.notes) : "El tutor no ha dejado notas adicionales."}
          </p>
        </div>

        <div style={{ marginTop: 32 }}>
          <p style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', margin: '0 0 16px', fontWeight: 700 }}>Acciones</p>
          <AppointmentDetailActions
            appointmentId={id}
            initialStatus={appt.status as string}
            initialNotes={appt.notes as string | null}
            initialCancelReason={appt.cancellation_reason as string | null}
            petId={appt.pet_id as string}
            modality={modality}
            isVirtual={isVirtual}
            initialInvoice={invoice}
            appointmentDate={appt.appointment_date as string}
          />
        </div>
      </div>
    </>
  )
}
