import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const fileId = req.nextUrl.searchParams.get('id')
  if (!fileId) {
    return NextResponse.json({ error: 'Falta ID del archivo' }, { status: 400 })
  }

  // Sanitización y defensa contra Directory Traversal
  // El ID debe ser un UUID válido o un nombre de archivo plano sin secuencias de escape
  if (fileId.includes('..') || fileId.includes('/') || fileId.includes('\\')) {
    return NextResponse.json({ error: 'ID de archivo inválido' }, { status: 400 })
  }

  const cookieStore = await cookies()

  // Función fetch intermedia con AbortSignal.timeout(5000)
  const timeoutFetch = (input: RequestInfo | URL, init?: RequestInit) => {
    return fetch(input, {
      ...init,
      signal: AbortSignal.timeout(5000)
    })
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: any[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options as any)
            )
          } catch {
            // Server Component context - can be ignored
          }
        },
      },
      global: {
        fetch: timeoutFetch
      }
    }
  )

  // a) Validar sesión del usuario
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  // Obtener rol del perfil del usuario
  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (profileErr || !profile) {
    return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
  }

  // Obtener registro del archivo para buscar su ruta en storage
  const { data: fileRecord, error: fileErr } = await supabase
    .from('pet_files')
    .select('id, pet_id, file_path, file_name')
    .eq('id', fileId)
    .single()

  if (fileErr || !fileRecord) {
    return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 })
  }

  // Sanitización de la ruta de almacenamiento recuperada de la base de datos
  if (fileRecord.file_path.includes('..')) {
    return NextResponse.json({ error: 'Ruta de archivo inválida' }, { status: 400 })
  }

  // b) Validar autorización según el rol
  if (profile.role === 'superadmin') {
    // Superadmin tiene acceso total
  } else if (profile.role === 'veterinarian') {
    // Verificar relación activa del veterinario con la mascota dueña del documento
    const { data: hasRelation, error: relErr } = await supabase.rpc('check_vet_pet_relation', {
      target_pet_id: fileRecord.pet_id,
      target_vet_id: user.id
    })

    if (relErr || !hasRelation) {
      return NextResponse.json({ error: 'Acceso denegado: sin relación activa con la mascota' }, { status: 403 })
    }
  } else if (profile.role === 'pet_owner') {
    // Validar propiedad directa de la mascota
    const { data: petOwned, error: petErr } = await supabase
      .from('pets')
      .select('id')
      .eq('id', fileRecord.pet_id)
      .eq('owner_id', profile.id)
      .maybeSingle()

    if (petErr || !petOwned) {
      return NextResponse.json({ error: 'Acceso denegado: no es el propietario de la mascota' }, { status: 403 })
    }
  } else {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  // c) Invocar createSignedUrl con vigencia estricta de 60 segundos (SSOT)
  const { data: signedData, error: signedErr } = await supabase.storage
    .from('pet-documents')
    .createSignedUrl(fileRecord.file_path, 60)

  if (signedErr || !signedData?.signedUrl) {
    return NextResponse.json({ error: 'No se pudo generar el enlace de descarga' }, { status: 500 })
  }

  // d) Descargar y pipear/canalizar el flujo continuo directamente
  try {
    const fileRes = await timeoutFetch(signedData.signedUrl)
    if (!fileRes.ok) {
      return NextResponse.json({ error: 'Error al obtener el archivo desde el almacenamiento' }, { status: 502 })
    }

    // Pipear/canalizar el flujo continuo (response.body) directamente para mantener RAM en ~0
    return new NextResponse(fileRes.body, {
      status: 200,
      headers: {
        'Content-Type': fileRes.headers.get('Content-Type') || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fileRecord.file_name}"`,
      }
    })
  } catch {
    return NextResponse.json({ error: 'Tiempo de espera agotado al descargar el archivo' }, { status: 504 })
  }
}
