'use server'

import { publishVetInforme } from '@/services/vet/informes.service'
import { revalidatePath } from 'next/cache'

export async function publishInformeAction(reportId: string) {
  try {
    const res = await publishVetInforme(reportId)
    if (res.success) {
      revalidatePath('/vet/informes')
    }
    return res
  } catch (err: any) {
    console.error('[publishInformeAction] Error:', err)
    return { success: false, error: err.message || 'Error al publicar el informe' }
  }
}
