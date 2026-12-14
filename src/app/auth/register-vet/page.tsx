import { getOnboardingProfile } from '@/app/actions/vet-onboarding'
import WizardContainer from '@/components/vet/onboarding/WizardContainer'
import { redirect } from 'next/navigation'

export const metadata = {
  title: 'Registro de Veterinarios',
  description: 'Únete a la red de profesionales veterinarios de VetPlatform. Digitaliza tu clínica, agenda consultas presenciales o videollamadas con IA clínica y gestiona historiales médicos.',
  alternates: {
    canonical: '/auth/register-vet',
  },
  openGraph: {
    title: 'Registro de Veterinarios · VetPlatform',
    description: 'Únete a VetPlatform como profesional veterinario. Digitaliza tu práctica médica con IA clínica, videoconsultas y gestión de pacientes.',
    url: 'https://example.com/auth/register-vet',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Registro de Veterinarios · VetPlatform',
      },
    ],
  },
}

export default async function RegisterVetPage() {
  const { data: profile } = await getOnboardingProfile()
  
  // Si el usuario ya completó el onboarding, no tiene nada que hacer aquí
  if (profile?.onboarding_completed && (profile.onboarding_step ?? 1) >= 9) {
    redirect('/vet/dashboard')
  }

  // Si no hay perfil, o si no hay step guardado, empezamos en el 1
  let initialStep = 1
  
  if (profile) {
    // El usuario ya existe. Si tiene un step guardado, lo usamos,
    // pero si es el paso 1, lo forzamos al paso 2 porque la cuenta ya está creada.
    if (profile.onboarding_step) {
      initialStep = Math.max(2, profile.onboarding_step)
    } else {
      initialStep = 2
    }
  }

  return (
    <WizardContainer 
      initialStep={initialStep} 
      initialData={profile || {}} 
    />
  )
}
