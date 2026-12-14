import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import { CheckCircle, XCircle, Shield } from 'lucide-react'
import AvatarUpload from '@/components/shared/AvatarUpload'
import LogoutButton from '@/components/shared/LogoutButton'
import LocationPicker from '@/components/vet/LocationPicker'
import { extractCoords } from '@/lib/geo'
import VerificationBanner from '@/components/vet/shared/VerificationBanner'

export const metadata = { title: 'Mi Perfil' }

const ROLE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
    veterinarian: { label: 'Veterinario/a',     color: '#0891b2', bg: '#ecfeff' },
  superadmin:   { label: 'Super Admin',       color: '#dc2626', bg: '#fef2f2' },
}

export default async function VetProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>
}) {
  const { success, error } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase.from('profiles')
    .select('role, full_name, phone, avatar_url, location, gender, country, state, city')
    .eq('user_id', user.id).single()

  const role = profile?.role ?? ''
  let roleTag = ROLE_LABELS[role]
  if (roleTag && role === 'veterinarian') {
    const label = profile?.gender === 'male' ? 'Veterinario' : profile?.gender === 'female' ? 'Veterinaria' : 'Veterinario/a'
    roleTag = { ...roleTag, label }
  }

  const coords = extractCoords(profile?.location)
  const initialLng = coords ? coords.lng : ''
  const initialLat = coords ? coords.lat : ''



  const inp = 'w-full rounded-xl border px-3 py-2.5 text-sm outline-none'
  const inpStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }

  return (
    <div>
      {/* Checkpoint de verificación — visible solo si review_status != 'approved' */}
      <VerificationBanner />

      {/* Alertas */}
      {(success || error) && (
        <div className="mb-4">
          {success === 'profile'  && <Alert ok msg="Perfil actualizado correctamente." />}
          {success === 'password' && <Alert ok msg="Contraseña cambiada correctamente." />}
          {error === 'match'  && <Alert msg="Las contraseñas no coinciden." />}
          {error === 'gender' && <Alert msg="Por favor selecciona un sexo / identificación válido." />}
          {error === 'wrong'  && <Alert msg="Contraseña actual incorrecta." />}
          {error === 'short'  && <Alert msg="La contraseña debe tener mínimo 8 caracteres." />}
          {error === 'fields' && <Alert msg="Completa todos los campos." />}
          {error === 'update' && <Alert msg="No se pudo actualizar la contraseña." />}
          {error === 'save'   && <Alert msg="No se pudo guardar el perfil. Inténtalo de nuevo." />}
        </div>
      )}

      {/* Cabecera de perfil — ancho completo */}
      <div className="bg-white rounded-2xl border p-6 mb-4 flex items-center gap-5 flex-wrap"
        style={{ borderColor: 'var(--vp-border)' }}>
        <AvatarUpload currentUrl={profile?.avatar_url} name={profile?.full_name} size={72} />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold truncate" style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            {profile?.full_name ?? 'Sin nombre'}
          </h1>
          <p className="text-sm mt-0.5 truncate" style={{ color: 'var(--vp-muted)' }}>{user.email}</p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {roleTag && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: roleTag.bg, color: roleTag.color }}>
                {roleTag.label}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Grid de dos columnas en desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Columna izquierda: datos personales */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <h2 className="font-semibold text-sm mb-4" style={{ color: 'var(--vp-ink)' }}>Datos personales</h2>
            <form action={saveProfile} className="space-y-4">
              <Label text="Correo electrónico">
                <input value={user.email ?? ''} readOnly disabled className={inp}
                  style={{ ...inpStyle, background: 'var(--vp-bg)', color: 'var(--vp-muted)' }} />
              </Label>
              <Label text="Nombre completo">
                <input name="full_name" defaultValue={profile?.full_name ?? ''} required className={inp} style={inpStyle} />
              </Label>
              <Label text="Sexo / Identificación">
                <select name="gender" defaultValue={(profile as any)?.gender ?? ''} required className={inp} style={{
                  ...inpStyle,
                  appearance: 'none',
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%238e8e93' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19.5 8.25l-7.5 7.5-7.5-7.5'/%3E%3C/svg%3E")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 12px center',
                  backgroundSize: '14px',
                  paddingRight: '36px',
                }}>
                  <option value="" disabled>Selecciona una opción</option>
                  <option value="male">Masculino / Hombre</option>
                  <option value="female">Femenino / Mujer</option>
                  <option value="other">Otro / Prefiero no decirlo</option>
                </select>
              </Label>
              <Label text="Teléfono">
                <input name="phone" defaultValue={profile?.phone ?? ''} type="tel" className={inp} style={inpStyle} placeholder="+34 600 000 000" />
              </Label>
              <Label text="País">
                <input name="country" defaultValue={profile?.country ?? ''} className={inp} style={inpStyle} placeholder="Ej. España" />
              </Label>
              <Label text="Provincia / Estado">
                <input name="state" defaultValue={profile?.state ?? ''} className={inp} style={inpStyle} placeholder="Ej. Madrid" />
              </Label>
              <Label text="Ciudad">
                <input name="city" defaultValue={profile?.city ?? ''} className={inp} style={inpStyle} placeholder="Ej. Barcelona" />
              </Label>
              <div style={{ borderTop: '1px solid var(--vp-border)', marginTop: 16, paddingTop: 16 }}>
                <h3 className="font-semibold text-xs mb-3" style={{ color: 'var(--vp-ink)' }}>Ubicación para emergencias</h3>
                <LocationPicker
                  initialLat={initialLat}
                  initialLng={initialLng}
                  inpClassName={inp}
                  inpStyle={inpStyle}
                />
              </div>
              <button type="submit" className="btn-vp px-5 py-2.5 text-sm">Guardar cambios</button>
            </form>
          </div>

          </div>

        {/* Columna derecha: seguridad + logout */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <h2 className="font-semibold text-sm mb-4 flex items-center gap-1.5" style={{ color: 'var(--vp-ink)' }}>
              <Shield size={14} strokeWidth={2} /> Seguridad
            </h2>
            <form action={changePassword} className="space-y-4">
              <Label text="Contraseña actual">
                <input name="current_password" type="password" required className={inp} style={inpStyle} />
              </Label>
              <Label text="Nueva contraseña">
                <input name="new_password" type="password" required minLength={8} className={inp} style={inpStyle} placeholder="mínimo 8 caracteres" />
              </Label>
              <Label text="Confirmar contraseña">
                <input name="confirm_password" type="password" required minLength={8} className={inp} style={inpStyle} />
              </Label>
              <button type="submit" className="btn-vp px-5 py-2.5 text-sm">Cambiar contraseña</button>
            </form>
          </div>

          <Link href="/vet/invitations/new"
            className="bg-white rounded-2xl border p-4 flex items-center gap-3 mb-3"
            style={{ borderColor: 'var(--vp-border)', textDecoration: 'none' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: 'var(--vp-ink)' }}>Invitar usuario</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--vp-muted)' }}>
                Envía una invitación a un nuevo tutor o colega
              </p>
            </div>
            <span style={{ color: 'var(--vp-hint)' }}>›</span>
          </Link>

          <Link href="/vet/support"
            className="bg-white rounded-2xl border p-4 flex items-center gap-3 mb-3"
            style={{ borderColor: 'var(--vp-border)', textDecoration: 'none' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: '#fff8e6', color: '#b07800' }}>
              <Shield size={18} strokeWidth={1.75} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: 'var(--vp-ink)' }}>Soporte y verificación</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--vp-muted)' }}>
                Contacta con el equipo o solicita cambios en tu clínica
              </p>
            </div>
            <span style={{ color: 'var(--vp-hint)' }}>›</span>
          </Link>

          <LogoutButton variant="danger" />
        </div>

      </div>
    </div>
  )
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--vp-muted)' }}>{text}</label>
      {children}
    </div>
  )
}

function Alert({ ok, msg }: { ok?: boolean; msg: string }) {
  const Icon = ok ? CheckCircle : XCircle
  return (
    <div className="rounded-xl p-4 mb-4 flex items-center gap-3"
      style={{ background: ok ? '#edfaf1' : '#fef2f2', border: `1px solid ${ok ? '#b2f0c9' : '#fecaca'}` }}>
      <Icon size={16} strokeWidth={2} style={{ color: ok ? '#1a7a3c' : '#dc2626', flexShrink: 0 }} />
      <p className="text-sm font-medium" style={{ color: ok ? '#1a7a3c' : '#dc2626' }}>{msg}</p>
    </div>
  )
}

async function saveProfile(formData: FormData) {
  'use server'
  const full_name = ((formData.get('full_name') as string) ?? '').trim()
  const phone = ((formData.get('phone') as string) ?? '').trim()
  const gender = ((formData.get('gender') as string) ?? '').trim()
  const latitudeRaw = ((formData.get('latitude') as string) ?? '').trim()
  const longitudeRaw = ((formData.get('longitude') as string) ?? '').trim()
  const country = ((formData.get('country') as string) ?? '').trim()
  const state = ((formData.get('state') as string) ?? '').trim()
  const city = ((formData.get('city') as string) ?? '').trim()

  const lat = latitudeRaw ? parseFloat(latitudeRaw) : null
  const lng = longitudeRaw ? parseFloat(longitudeRaw) : null
  const location = (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng))
    ? `POINT(${lng} ${lat})`
    : null

  const sb = await createClient()
  const admin = createAdminClient()
  const { data: { user: u } } = await sb.auth.getUser()
  if (!u) redirect('/auth/login')
  if (gender && !['male', 'female', 'other'].includes(gender)) {
    redirect('/vet/profile?error=gender')
  }

  const { error: updateErr } = await admin.from('profiles')
    .update({
      full_name,
      phone: phone || null,
      location,
      gender: gender || null,
      country: country || null,
      state: state || null,
      city: city || null,
    })
    .eq('user_id', u.id)
  
  if (updateErr) {
    console.error('Error updating vet profile:', updateErr)
    redirect('/vet/profile?error=save')
  }
  revalidatePath('/vet', 'layout')
  redirect('/vet/profile?success=profile')
}

async function changePassword(formData: FormData) {
  'use server'
  const current = formData.get('current_password') as string
  const next    = formData.get('new_password') as string
  const confirm = formData.get('confirm_password') as string
  if (!current || !next || !confirm) redirect('/vet/profile?error=fields')
  if (next !== confirm)              redirect('/vet/profile?error=match')
  if (next.length < 8)              redirect('/vet/profile?error=short')
  const sb = await createClient()
  const { data: { user: u } } = await sb.auth.getUser()
  if (!u) redirect('/auth/login')
  const { error: verifyErr } = await sb.auth.signInWithPassword({ email: u.email!, password: current })
  if (verifyErr) redirect('/vet/profile?error=wrong')
  const { error: updErr } = await sb.auth.updateUser({ password: next })
  if (updErr) redirect('/vet/profile?error=update')
  redirect('/vet/profile?success=password')
}
