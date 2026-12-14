import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import AvatarUpload from '@/components/shared/AvatarUpload'
import LogoutButton from '@/components/shared/LogoutButton'
import { ensureProfile } from '@/lib/ensure-profile'
import LocationPicker from '@/components/vet/LocationPicker'
import { extractCoords } from '@/lib/geo'
import { VpSelect } from '@/components/shared/VpSelect'
import PrimaryVetSelect from '@/components/owner/PrimaryVetSelect'

export const metadata = { title: 'Mi Cuenta' }

export default async function OwnerSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>
}) {
  const { success, error } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  await ensureProfile(user)

  const admin = createAdminClient()
  const [profileRes, vetProfilesRes, ratingsRes, apptsRes] = await Promise.all([
    admin.from('profiles')
      .select('id, full_name, phone, avatar_url, country, state, city, location, gender, primary_vet_id, notifications_enabled')
      .eq('user_id', user.id).single(),
    admin.from('profiles')
      .select('id, full_name, role, avatar_url, specialty')
      .in('role', ['veterinarian'])
      .order('full_name'),
    admin.from('appointment_ratings')
      .select('appointment_id, rating')
      .eq('rated_by', 'owner'),
    admin.from('appointments')
      .select('id, vet_id')
      .eq('status', 'completed')
  ])

  const profile = profileRes.data
  if (!profile) redirect('/auth/login')

  const vetProfiles = vetProfilesRes.data ?? []
  const ratings = ratingsRes.data ?? []
  const appointments = apptsRes.data ?? []

  // Calcular el promedio de valoraciones para cada veterinario
  const ratingMap = new Map<string, { sum: number; count: number }>()
  const apptRatingMap = new Map(ratings.map(r => [r.appointment_id, r.rating]))

  for (const appt of appointments) {
    if (!appt.vet_id) continue
    const r = apptRatingMap.get(appt.id)
    if (typeof r === 'number') {
      if (!ratingMap.has(appt.vet_id)) {
        ratingMap.set(appt.vet_id, { sum: 0, count: 0 })
      }
      const stats = ratingMap.get(appt.vet_id)!
      stats.sum += r
      stats.count += 1
    }
  }

  const vetsWithStats = vetProfiles.map(vp => {
    const stats = ratingMap.get(vp.id)
    const average = stats && stats.count > 0 ? stats.sum / stats.count : 0
    const count = stats ? stats.count : 0
    return {
      id: vp.id,
      full_name: vp.full_name,
      avatar_url: vp.avatar_url,
      specialty: vp.specialty,
      rating: { average, count }
    }
  })

  const coords = extractCoords(profile?.location)
  const initialLng = coords ? coords.lng : ''
  const initialLat = coords ? coords.lat : ''



  return (
    <>
      <style>{`
        html, body { margin:0; padding:0; background:#f2f2f7; font-family:var(--vp-font-body); }
        .prof { min-height:100svh; max-width:600px; margin:0 auto; }
        .prof-header { background:linear-gradient(160deg,#3ba99c 0%,#ff9e9e 100%); padding:calc(env(safe-area-inset-top) + 20px) 20px 28px; }
        .prof-header-inner { display:flex; align-items:center; gap:4px; margin-bottom:20px; }
        .prof-back { color:rgba(255,255,255,.85); font-size:22px; text-decoration:none; line-height:1; padding:4px 8px 4px 0; }
        .prof-title { color:#fff; font-size:20px; font-weight:800; margin:0; font-family:var(--vp-font-display); }
        .prof-hero { display:flex; align-items:center; gap:16px; }
        .prof-name { color:#fff; font-size:22px; font-weight:700; margin:0 0 3px; font-family:var(--vp-font-display); }
        .prof-email { color:rgba(255,255,255,.75); font-size:13px; margin:0; }
        .prof-clinic { display:inline-flex; align-items:center; gap:5px; margin-top:6px; background:rgba(255,255,255,.2); color:#fff; font-size:11px; font-weight:600; padding:3px 10px; border-radius:20px; }
        .prof-body { padding:16px 16px calc(env(safe-area-inset-bottom) + 32px); }
        .card { background:#fff; border-radius:20px; padding:20px; margin-bottom:14px; box-shadow:0 1px 3px rgba(0,0,0,.06); }
        .card-title { font-size:14px; font-weight:700; color:#1c1c1e; margin:0 0 16px; }
        .field { margin-bottom:14px; }
        .field label { display:block; font-size:12px; font-weight:600; color:#8e8e93; margin-bottom:5px; text-transform:uppercase; letter-spacing:.4px; }
        .field input { width:100%; padding:11px 14px; border-radius:12px; border:1.5px solid #e5e5ea; font-size:16px; color:#1c1c1e; background:#fff; box-sizing:border-box; outline:none; font-family:inherit; }
        .field input:focus { border-color:#3ba99c; }
        .field input:disabled { background:#f9f9f9; color:#8e8e93; }
        .btn-save { width:100%; padding:13px; border-radius:14px; background:#3ba99c; color:#fff; font-size:15px; font-weight:700; border:none; cursor:pointer; font-family:inherit; }
        .owner-loc-inp { width:100%; padding:11px 14px; border-radius:12px; border:1.5px solid #e5e5ea; font-size:14px; color:#1c1c1e; background:#fff; box-sizing:border-box; outline:none; font-family:inherit; }
        .alert { padding:12px 16px; border-radius:14px; margin-bottom:14px; display:flex; align-items:center; gap:10px; font-size:13px; font-weight:600; }
        .alert-ok  { background:#edfaf1; border:1px solid #b2f0c9; color:#1a7a3c; }
        .alert-err { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; }
        @media(min-width:768px){
          .prof-header { background:none; padding:32px 0 0; }
          .prof-back { color:#3ba99c; }
          .prof-title { color:#1c1c1e; font-size:24px; }
          .prof-hero { flex-direction:column; align-items:flex-start; }
          .prof-name { color:#1c1c1e; }
          .prof-email { color:#8e8e93; }
          .prof-clinic { background:#f2f2f7; color:#1c1c1e; }
          .prof-body { padding:20px 0 64px; }
        }
        .toggle-checkbox { opacity: 0; width: 0; height: 0; }
        .toggle-bg {
          position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
          background-color: #e5e5ea;
          transition: .4s; border-radius: 34px;
        }
        .toggle-knob {
          position: absolute; height: 20px; width: 20px; left: 4px; bottom: 4px;
          background-color: white; transition: .4s; border-radius: 50%;
        }
        .toggle-checkbox:checked + .toggle-bg {
          background-color: #3ba99c;
        }
        .toggle-checkbox:checked + .toggle-bg > .toggle-knob {
          transform: translateX(22px);
        }
      `}</style>

      <div className="prof">
        <div className="prof-header">
          <div className="prof-header-inner">
            <Link href="/owner/dashboard" className="prof-back">←</Link>
            <h1 className="prof-title">Mi cuenta</h1>
          </div>
          <div className="prof-hero">
            <AvatarUpload currentUrl={profile?.avatar_url} name={profile?.full_name} size={68} />
            <div>
              <p className="prof-name">{profile?.full_name ?? 'Sin nombre'}</p>
              <p className="prof-email">{user.email}</p>
            </div>
          </div>
        </div>

        <div className="prof-body">
          {success === 'profile'  && <div className="alert alert-ok">Perfil actualizado correctamente.</div>}
          {success === 'password' && <div className="alert alert-ok">Contraseña cambiada correctamente.</div>}
          {error === 'save'   && <div className="alert alert-err">No se pudo guardar el perfil. Inténtalo de nuevo.</div>}
          {error === 'gender' && <div className="alert alert-err">Por favor selecciona un sexo / identificación válido.</div>}
          {error === 'match'  && <div className="alert alert-err">Las contraseñas no coinciden.</div>}
          {error === 'wrong'  && <div className="alert alert-err">Contraseña actual incorrecta.</div>}
          {error === 'short'  && <div className="alert alert-err">La contraseña debe tener mínimo 8 caracteres.</div>}
          {error === 'fields' && <div className="alert alert-err">Completa todos los campos.</div>}
          {error === 'update' && <div className="alert alert-err">No se pudo actualizar la contraseña.</div>}

          {/* Datos personales */}
          <div className="card">
            <p className="card-title">Datos personales</p>
            <form action={saveProfile}>
              <div className="field">
                <label>Correo electrónico</label>
                <input value={user.email ?? ''} readOnly disabled />
              </div>
              <div className="field">
                <label>Nombre completo</label>
                <input name="full_name" defaultValue={profile?.full_name ?? ''} required />
              </div>
              <div className="field">
                <label>Sexo / Identificación</label>
                <VpSelect
                  value=""
                  name="gender"
                  defaultValue={(profile as any)?.gender ?? ''}
                  placeholder="Selecciona una opción"
                  options={[
                    { value: 'male', label: 'Masculino / Hombre' },
                    { value: 'female', label: 'Femenino / Mujer' },
                    { value: 'other', label: 'Otro / Prefiero no decirlo' },
                  ]}
                  required
                />
              </div>
              <div className="field">
                <label>Teléfono</label>
                <input name="phone" defaultValue={profile?.phone ?? ''} type="tel" placeholder="+34 600 000 000" />
              </div>
              <div className="field">
                <label>País</label>
                <input name="country" defaultValue={(profile as any)?.country ?? ''} placeholder="Ej. España" />
              </div>
              <div className="field">
                <label>Provincia / Estado</label>
                <input name="state" defaultValue={(profile as any)?.state ?? ''} placeholder="Ej. Madrid" />
              </div>
              <div className="field">
                <label>Ciudad</label>
                <input name="city" defaultValue={(profile as any)?.city ?? ''} placeholder="Ej. Alcalá de Henares" />
              </div>

              {/* Ubicación Geográfica */}
              <div style={{ borderTop: '1px solid #e5e5ea', marginTop: 24, paddingTop: 20, marginBottom: 20 }}>
                <p className="card-title" style={{ fontSize: 13, marginBottom: 12 }}>Ubicación geográfica para emergencias</p>
                <LocationPicker
                  initialLat={initialLat}
                  initialLng={initialLng}
                  inpClassName="owner-loc-inp"
                />
              </div>

              <button type="submit" className="btn-save">Guardar cambios</button>
            </form>
          </div>

          {/* Preferencias */}
          <div className="card">
            <p className="card-title">Preferencias</p>
            <form action={savePreferences}>
              <div className="field">
                <label>Veterinario de cabecera</label>
                <PrimaryVetSelect
                  vets={vetsWithStats}
                  initialValue={(profile as any)?.primary_vet_id}
                  name="primary_vet_id"
                />
              </div>

              <div className="field" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 24 }}>
                <div>
                  <label style={{ margin: 0 }}>Notificaciones</label>
                  <span style={{ fontSize: 13, color: '#8e8e93', display: 'block', marginTop: 2, textTransform: 'none', fontWeight: 400, letterSpacing: 'normal' }}>Recibir alertas de citas y mensajes</span>
                </div>
                <label style={{ position: 'relative', display: 'inline-block', width: 50, height: 28 }}>
                  <input 
                    type="checkbox" 
                    name="notifications_enabled" 
                    defaultChecked={(profile as any)?.notifications_enabled ?? true}
                    className="toggle-checkbox"
                  />
                  <div className="toggle-bg">
                    <span className="toggle-knob" />
                  </div>
                </label>
              </div>

              <button type="submit" className="btn-save">Guardar preferencias</button>
            </form>
          </div>

          {/* Seguridad */}
          <div className="card">
            <p className="card-title">Seguridad</p>
            <form action={changePassword}>
              <div className="field">
                <label>Contraseña actual</label>
                <input name="current_password" type="password" required />
              </div>
              <div className="field">
                <label>Nueva contraseña</label>
                <input name="new_password" type="password" required minLength={8} placeholder="mínimo 8 caracteres" />
              </div>
              <div className="field">
                <label>Confirmar contraseña</label>
                <input name="confirm_password" type="password" required minLength={8} />
              </div>
              <button type="submit" className="btn-save">Cambiar contraseña</button>
            </form>
          </div>

          {/* Invitación */}
          <Link href="/owner/invitations/new" className="card" style={{ display:'flex', alignItems:'center', gap:14, textDecoration:'none', padding: '16px 20px' }}>
            <div style={{
              width:42, height:42, borderRadius:12, flexShrink:0,
              background:'var(--vp-coral-soft)', display:'flex', alignItems:'center', justifyContent:'center',
              color:'var(--vp-coral)',
            }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <p style={{ fontSize:14, fontWeight:700, color:'#1c1c1e', margin:'0 0 2px' }}>Invitar usuario</p>
              <p style={{ fontSize:12, color:'#8e8e93', margin:0 }}>Invita a otro tutor a registrarse</p>
            </div>
            <span style={{ color:'#c7c7cc', fontSize:20, flexShrink:0 }}>›</span>
          </Link>

          {/* Soporte */}
          <Link href="/owner/support" className="card" style={{ display:'flex', alignItems:'center', gap:14, textDecoration:'none', padding: '16px 20px' }}>
            <div style={{
              width:42, height:42, borderRadius:12, flexShrink:0,
              background:'var(--vp-warning)', display:'flex', alignItems:'center', justifyContent:'center',
              color:'var(--vp-warning-fg)', fontSize:22, fontWeight:700,
            }}>?</div>
            <div style={{ flex:1, minWidth:0 }}>
              <p style={{ fontSize:14, fontWeight:700, color:'#1c1c1e', margin:'0 0 2px' }}>¿Eres veterinario o tienes una clínica?</p>
              <p style={{ fontSize:12, color:'#8e8e93', margin:0 }}>Solicita verificación y contacta con soporte</p>
            </div>
            <span style={{ color:'#c7c7cc', fontSize:20, flexShrink:0 }}>›</span>
          </Link>

          <LogoutButton variant="danger" />
        </div>
      </div>
    </>
  )
}

async function saveProfile(formData: FormData) {
  'use server'
  const full_name = ((formData.get('full_name') as string) ?? '').trim()
  const phone = ((formData.get('phone') as string) ?? '').trim()
  const country = ((formData.get('country') as string) ?? '').trim()
  const state = ((formData.get('state') as string) ?? '').trim()
  const city = ((formData.get('city') as string) ?? '').trim()
  const gender = ((formData.get('gender') as string) ?? '').trim()
  const latitudeRaw = ((formData.get('latitude') as string) ?? '').trim()
  const longitudeRaw = ((formData.get('longitude') as string) ?? '').trim()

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
    redirect('/owner/settings?error=gender')
  }

  const { error: updateErr } = await admin.from('profiles')
    .update({
      full_name,
      phone: phone || null,
      country: country || null,
      state: state || null,
      city: city || null,
      location,
      gender: gender || null,
    })
    .eq('user_id', u.id)
  
  if (updateErr) {
    console.error('Error updating owner profile:', updateErr)
    redirect('/owner/settings?error=save')
  }
  revalidatePath('/owner/settings')
  revalidatePath('/owner/dashboard')
  redirect('/owner/settings?success=profile')
}

async function changePassword(formData: FormData) {
  'use server'
  const current = formData.get('current_password') as string
  const next    = formData.get('new_password') as string
  const confirm = formData.get('confirm_password') as string
  if (!current || !next || !confirm) redirect('/owner/settings?error=fields')
  if (next !== confirm)              redirect('/owner/settings?error=match')
  if (next.length < 8)              redirect('/owner/settings?error=short')
  const sb = await createClient()
  const { data: { user: u } } = await sb.auth.getUser()
  if (!u) redirect('/auth/login')
  const { error: verifyErr } = await sb.auth.signInWithPassword({ email: u.email!, password: current })
  if (verifyErr) redirect('/owner/settings?error=wrong')
  const { error: updErr } = await sb.auth.updateUser({ password: next })
  if (updErr) redirect('/owner/settings?error=update')
  redirect('/owner/settings?success=password')
}

async function savePreferences(formData: FormData) {
  'use server'
  const primary_vet_id = (formData.get('primary_vet_id') as string) || null
  const notifications_enabled = formData.get('notifications_enabled') === 'on'
  
  const sb = await createClient()
  const admin = createAdminClient()
  const { data: { user: u } } = await sb.auth.getUser()
  if (!u) redirect('/auth/login')

  // Get owner profile ID
  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', u.id)
    .single()

  if (!profile) redirect('/owner/settings?error=save')

  const { error: updateErr } = await admin.from('profiles')
    .update({ primary_vet_id, notifications_enabled })
    .eq('id', profile.id)

  if (updateErr) {
    console.error('Error updating preferences:', updateErr)
    redirect('/owner/settings?error=save')
  }

  // Sync pets assigned_vet_id with primary_vet_id
  const { error: petsErr } = await admin.from('pets')
    .update({ assigned_vet_id: primary_vet_id })
    .eq('owner_id', profile.id)
    .eq('is_active', true)

  if (petsErr) {
    console.error('Error syncing pets veterinarian:', petsErr)
  }

  revalidatePath('/owner/settings')
  revalidatePath('/owner/dashboard')
  revalidatePath('/directorio')
  redirect('/owner/settings?success=profile')
}
