'use server'

import {
  saveMedicalService,
  toggleServiceActiveStatus,
  deleteMedicalService
} from '@/services/vet/services.service'
import type { MedicalService } from '@/services/vet/services.utils'
import { revalidatePath } from 'next/cache'

export async function upsertServiceAction(payload: Partial<MedicalService>) {
  try {
    const res = await saveMedicalService(payload)
    if (res.success) {
      revalidatePath('/vet/servicios')
    }
    return res
  } catch (err: any) {
    console.error('[upsertServiceAction] Error:', err)
    return { success: false, error: err.message || 'Error al procesar el servicio' }
  }
}

export async function toggleServiceActiveAction(serviceId: string, newActiveState: boolean) {
  try {
    const res = await toggleServiceActiveStatus(serviceId, newActiveState)
    if (res.success) {
      revalidatePath('/vet/servicios')
    }
    return res
  } catch (err: any) {
    console.error('[toggleServiceActiveAction] Error:', err)
    return { success: false, error: err.message || 'Error al cambiar la disponibilidad' }
  }
}

export async function deleteServiceAction(serviceId: string) {
  try {
    const res = await deleteMedicalService(serviceId)
    if (res.success) {
      revalidatePath('/vet/servicios')
    }
    return res
  } catch (err: any) {
    console.error('[deleteServiceAction] Error:', err)
    return { success: false, error: err.message || 'Error al eliminar el servicio' }
  }
}

export async function autoCategorizeServicesAction() {
  try {
    const { autoCategorizeVetServices } = await import('@/services/vet/services.service')
    const res = await autoCategorizeVetServices()
    if (res.success) {
      revalidatePath('/vet/servicios')
    }
    return res
  } catch (err: any) {
    console.error('[autoCategorizeServicesAction] Error:', err)
    return { success: false, error: err.message || 'Error al autocategorizar servicios', count: 0 }
  }
}
