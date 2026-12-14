import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getClientIp } from '@/lib/ip'
import { checkRateLimit } from '@/lib/redis'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(req)
  const rateCheck = await checkRateLimit({
    ip,
    email: `rx_dispense:${ip}`,
    maxRequests: 10,
    windowSeconds: 60,
  })

  if (rateCheck.blocked) {
    return NextResponse.json(
      { error: 'Demasiadas solicitudes de dispensación. Por favor espera un momento.' },
      { status: 429 }
    )
  }

  const { id } = await params
  const admin = createAdminClient()

  // Verify prescription exists and is not already dispensed
  const { data: prescription } = await admin
    .from('prescriptions')
    .select('id, created_at, medications')
    .eq('id', id)
    .single()

  if (!prescription) {
    return NextResponse.json({ error: 'Receta no encontrada' }, { status: 404 })
  }

  // Check if prescription is expired
  const expiryDate = getPrescriptionExpiryDate(prescription.created_at, prescription.medications ?? [])
  if (expiryDate <= new Date()) {
    return NextResponse.json(
      { error: 'Esta receta médica ha vencido y no puede ser dispensada' },
      { status: 410 }
    )
  }

  // Check if already dispensed
  const { data: existingScans } = await admin
    .from('prescription_scans')
    .select('id, dispensed, created_at')
    .eq('prescription_id', id)

  const alreadyDispensed = existingScans?.some(s => s.dispensed) ?? false
  if (alreadyDispensed) {
    return NextResponse.json({ error: 'Esta receta ya fue dispensada anteriormente' }, { status: 409 })
  }

  // Mark the most recent scan as dispensed (or create a new dispensed scan if none exist)
  const lastScan = existingScans && existingScans.length > 0
    ? [...existingScans].sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()).at(-1)
    : null

  if (lastScan) {
    const { error } = await admin
      .from('prescription_scans')
      .update({ dispensed: true, dispensed_at: new Date().toISOString() })
      .eq('id', lastScan.id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  } else {
    // No prior scan recorded (edge case: dispense button hit directly without page load registering scan)
    const ip = getClientIp(req)
    const userAgent = req.headers.get('user-agent') ?? null

    const { error } = await admin
      .from('prescription_scans')
      .insert({
        prescription_id: id,
        ip_address: ip,
        user_agent: userAgent,
        dispensed: true,
        dispensed_at: new Date().toISOString(),
      })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  return NextResponse.json({ success: true })
}
