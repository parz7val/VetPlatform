import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const metadata = { title: 'Gestión de Cuenta' }

export default async function OwnerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  return (
    <>
      <style>{`
        html, body { margin:0; padding:0; background:#f2f2f7; font-family:var(--vp-font-body); }
        .prof { min-height:100svh; max-width:600px; margin:0 auto; padding: calc(env(safe-area-inset-top) + 20px) 20px calc(env(safe-area-bottom) + 32px); }
        .prof-header { display:flex; align-items:center; gap:4px; margin-bottom:20px; }
        .prof-back { color:var(--vp-coral); font-size:22px; text-decoration:none; line-height:1; padding:4px 8px 4px 0; }
        .prof-title { color:#1c1c1e; font-size:24px; font-weight:800; margin:0; font-family:var(--vp-font-display); }
        .card { background:#fff; border-radius:20px; padding:20px; margin-bottom:14px; box-shadow:0 1px 3px rgba(0,0,0,.06); }
        .card-title { font-size:16px; font-weight:700; color:#1c1c1e; margin:0 0 16px; }
        .alert-err { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; padding:12px 16px; border-radius:14px; margin-bottom:14px; font-size:13px; font-weight:600; }
        .btn-danger { width:100%; padding:13px; border-radius:14px; background:#dc2626; color:#fff; font-size:15px; font-weight:700; border:none; cursor:pointer; font-family:inherit; margin-top: 16px; }
        .warning-text { font-size: 13px; color: #666; margin-bottom: 16px; line-height: 1.5; }
        .checkbox-container { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 16px; }
        .checkbox-container input { margin-top: 2px; width: 16px; height: 16px; accent-color: var(--vp-coral); }
        .checkbox-container label { font-size: 13px; color: #1c1c1e; line-height: 1.4; font-weight: 500; }
        @media(min-width:768px){
          .prof { padding: 40px 0 64px; }
        }
      `}</style>
      <div className="prof">
        <div className="prof-header">
          <Link href="/owner/settings" className="prof-back">←</Link>
          <h1 className="prof-title">Gestión de Cuenta</h1>
        </div>

        {error === 'delete_failed' && <div className="alert-err">No se pudo eliminar la cuenta. Por favor, contacta a soporte.</div>}
        {error === 'confirm_required' && <div className="alert-err">Debes confirmar la eliminación de la cuenta.</div>}

        <div className="card">
          <p className="card-title" style={{ color: '#dc2626' }}>Eliminar Cuenta Definitivamente</p>
          <p className="warning-text">
            Esta acción es <strong>irreversible</strong>. Se eliminará tu acceso a la plataforma. 
            Según la legislación vigente, los historiales clínicos, recetas y facturas asociadas a tus mascotas serán retenidos de forma segura durante 5 años por obligación legal.
          </p>
          <form action={deleteAccount}>
            <div className="checkbox-container">
              <input type="checkbox" id="confirm" name="confirm" required />
              <label htmlFor="confirm">
                Entiendo que esta acción no se puede deshacer y que los datos clínicos se retendrán por 5 años por imperativo legal.
              </label>
            </div>
            <button type="submit" className="btn-danger">Eliminar mi cuenta</button>
          </form>
        </div>
      </div>
    </>
  )
}

async function deleteAccount(formData: FormData) {
  'use server'
  const confirm = formData.get('confirm')
  if (!confirm) redirect('/owner/profile?error=confirm_required')

  const sb = await createClient()
  const admin = createAdminClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) redirect('/auth/login')

  try {
    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (profile) {
      const { data: pets } = await admin
        .from('pets')
        .select('id')
        .eq('owner_id', profile.id)

      const petIds = pets?.map(p => p.id) || []

      if (petIds.length > 0) {
        const fiveYearsFromNow = new Date()
        fiveYearsFromNow.setFullYear(fiveYearsFromNow.getFullYear() + 5)
        const locked_until = fiveYearsFromNow.toISOString()

        await admin
          .from('medical_records')
          .update({ retention_locked_until: locked_until } as any)
          .in('pet_id', petIds)
          
        await admin
          .from('pets')
          .update({ is_active: false })
          .eq('owner_id', profile.id)
      }

      const { error: anonErr } = await admin
        .from('profiles')
        .update({
          full_name: 'Usuario Anonimizado',
          email: `deleted_${user.id}@vetplatform.local`,
          phone: null,
          user_id: null 
        })
        .eq('id', profile.id)

      if (anonErr) {
        console.error('[OwnerProfile] Error anonymizing profile:', anonErr)
        throw anonErr
      }
    }

    const { error: delErr } = await admin.auth.admin.deleteUser(user.id)
    if (delErr) {
      console.error('[OwnerProfile] Error deleting auth user:', delErr)
      throw delErr
    }

    await sb.auth.signOut()

  } catch (err) {
    console.error('[OwnerProfile] Error in account deletion process:', err)
    redirect('/owner/profile?error=delete_failed')
  }

  redirect('/')
}
