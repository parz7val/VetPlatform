import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decodeOtpToken } from '@/lib/otp'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const attempt_id = searchParams.get('attempt_id')
  const email = searchParams.get('email')

  if (!attempt_id || !email) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
  }

  try {
    const admin = createAdminClient()
    
    // Check auth_attempts first
    const { data: attempt } = await admin.from('auth_attempts').select('email, status').eq('attempt_id', attempt_id).single()
    if (attempt && attempt.status === 'success' && attempt.email === email) {
      return NextResponse.json({ verified: true })
    }

    // Validate the attempt_id actually belongs to the user to prevent unauthenticated email enumeration
    let isValidAttempt = false
    
    // Condition 1: It is in auth_attempts and belongs to this email
    if (attempt && attempt.email === email) {
      isValidAttempt = true
    } else {
      // Condition 2: It is in the user's secure cookie and belongs to this email
      const token = req.cookies.get('pf_otp')?.value
      if (token) {
        const decoded = decodeOtpToken(token)
        if (decoded && decoded.attemptId === attempt_id && decoded.email === email) {
          isValidAttempt = true
        }
      }
    }

    if (!isValidAttempt) {
      // attempt_id is unknown or invalid. Do not fallback to checking the user status.
      return NextResponse.json({ verified: false })
    }

    // Fallback to Supabase check ONLY if the attempt is valid
    const { data: isVerified, error } = await admin.rpc('check_user_email_verified', { p_email: email })
    
    if (error) {
      console.error('[verify-otp-status] Supabase RPC error:', error.message)
      return NextResponse.json({ verified: false })
    }

    if (isVerified) {
      return NextResponse.json({ verified: true })
    }
  } catch (e) {
    console.error('[verify-otp-status] unexpected error:', e)
  }

  return NextResponse.json({ verified: false })
}
