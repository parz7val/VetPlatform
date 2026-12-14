'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export async function clearOtpAndGoBack() {
  const cookieStore = await cookies()
  cookieStore.delete('pf_otp')
  redirect('/auth/register')
}
