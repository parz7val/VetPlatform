'use server'

/**
 * Vet Onboarding — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO re-exporta las llamadas al servicio como Server Actions.
 *  - Toda la lógica de negocio reside en src/services/onboarding.ts.
 *  - No se necesita revalidatePath ya que el onboarding se navega client-side.
 */
import {
  processIdentityStep as svcProcessIdentityStep,
  processVerificationStep as svcProcessVerificationStep,
  processDocumentationStep as svcProcessDocumentationStep,
  submitForReview as svcSubmitForReview,
  processProfileStep as svcProcessProfileStep,
  processSignatureStep as svcProcessSignatureStep,
  completeOnboarding as svcCompleteOnboarding,
  getOnboardingProfile as svcGetOnboardingProfile,
  uploadOnboardingFile as svcUploadOnboardingFile,
  getOnboardingPreviewUrl as svcGetOnboardingPreviewUrl,
  removeOnboardingFile as svcRemoveOnboardingFile,
  type IdentityStepInput,
  type VerificationStepInput,
  type DocumentationStepInput,
  type ProfileStepInput,
  type SignatureStepInput,
} from '@/services/onboarding'


export async function processIdentityStep(data: IdentityStepInput | unknown) {
  return svcProcessIdentityStep(data)
}

export async function processVerificationStep(data: VerificationStepInput | unknown) {
  return svcProcessVerificationStep(data)
}

export async function processDocumentationStep(data: DocumentationStepInput | unknown) {
  return svcProcessDocumentationStep(data)
}

export async function submitForReview() {
  return svcSubmitForReview()
}

export async function processProfileStep(data: ProfileStepInput | unknown) {
  return svcProcessProfileStep(data)
}

export async function processSignatureStep(data: SignatureStepInput | unknown) {
  return svcProcessSignatureStep(data)
}

export async function completeOnboarding() {
  return svcCompleteOnboarding()
}

export async function getOnboardingProfile() {
  return svcGetOnboardingProfile()
}

export async function uploadOnboardingFileAction(formData: FormData, bucketName?: string, folderName?: string) {
  return svcUploadOnboardingFile(formData, bucketName, folderName)
}

export async function getOnboardingPreviewUrlAction(storagePath: string) {
  return svcGetOnboardingPreviewUrl(storagePath)
}

export async function removeOnboardingFileAction(storagePath: string) {
  return svcRemoveOnboardingFile(storagePath)
}

export async function getVetVerificationStatusAction() {
  const res = await svcGetOnboardingProfile()
  return {
    review_status: res.data?.review_status ?? null,
    onboarding_step: res.data?.onboarding_step ?? 0,
  }
}

