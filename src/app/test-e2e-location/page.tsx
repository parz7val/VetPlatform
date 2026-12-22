import { notFound } from 'next/navigation'
import TestE2ELocationClient from './TestE2ELocationClient'

export const dynamic = 'force-dynamic'

export default function TestE2ELocationPage() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_E2E_ROUTES !== 'true') {
    notFound()
  }

  return <TestE2ELocationClient />
}
