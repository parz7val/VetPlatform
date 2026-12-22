import type { VpSelectOption } from '@/components/shared/VpSelect'
import type { PromoBanner } from '@/types'

export const DEFAULT_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80'

export const DEFAULT_BANNER_GRADIENT = 'from-red-50/70 via-red-50/40 to-amber-50/30'

export interface PromoBannerFormData {
  title: string
  subtitle: string
  tag: string
  ctaText: string
  placementLocation: string
  destinationChoice: string
  customUrl: string
  bgGradient: string
  imageChoice: string
  customImageUrl: string
  iconName: string
}

export const DEFAULT_BANNER_FORM: PromoBannerFormData = {
  title: 'Plan de Salud',
  subtitle: 'Cuida de su salud todo el año con ventajas exclusivas.',
  tag: 'NUEVO',
  ctaText: 'Contratar Plan',
  placementLocation: 'dashboard_owner',
  destinationChoice: '/owner/plans',
  customUrl: '',
  bgGradient: DEFAULT_BANNER_GRADIENT,
  imageChoice: DEFAULT_BANNER_IMAGE,
  customImageUrl: '',
  iconName: 'Shield',
}

export const PLACEMENT_OPTIONS: VpSelectOption[] = [
  {
    value: 'dashboard_owner',
    label: '🏠 Inicio del Tutor (Dashboard Banner)',
    description: 'Rotador publicitario principal en el inicio del dueño de mascota.',
  },
  {
    value: 'store_header',
    label: '🛒 Cabecera de la Tienda de Productos',
    description: 'Banner promocional superior en el catálogo y tienda.',
  },
  {
    value: 'pet_health_card',
    label: '🐾 Ficha Médica & Salud de Mascota',
    description: 'Tarjeta promocional destacada en el perfil de la mascota.',
  },
]

export const DESTINATION_OPTIONS: VpSelectOption[] = [
  {
    value: '/owner/plans',
    label: '🛡️ Contratar Plan de Salud',
    description: 'Lleva a la página de planes de salud (/owner/plans).',
  },
  {
    value: '/marketplace?category=antiparasitarios',
    label: '🛍️ Tienda de Antiparasitarios',
    description: 'Filtra la tienda en categoría antiparasitarios.',
  },
  {
    value: '/owner/appointments',
    label: '📅 Agendar Cita Veterinaria',
    description: 'Abre el flujo de reserva de cita médica.',
  },
  {
    value: '/owner/dashboard#tips',
    label: '💡 Consejos & Tips de Salud',
    description: 'Desplaza al bloque de consejos de salud.',
  },
  {
    value: 'custom',
    label: '🔗 Enlace Personalizado...',
    description: 'Escribe una dirección o ruta personalizada.',
  },
]

export const IMAGE_OPTIONS: VpSelectOption[] = [
  {
    value: DEFAULT_BANNER_IMAGE,
    label: '🐶 Perros & Gatos (Plan de Salud)',
    description: 'Ilustración fotográfica de perro y gato jugando.',
  },
  {
    value: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=400&q=80',
    label: '💊 Antiparasitarios & Medicina',
    description: 'Imagen de frasco y productos de cuidado veterinario.',
  },
  {
    value: 'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=400&q=80',
    label: '🩺 Consulta & Chequeo Vet',
    description: 'Fotografía de revisión médica veterinaria.',
  },
  {
    value: 'custom',
    label: '📷 URL de Imagen Personalizada...',
    description: 'Ingresa un enlace directo a una imagen de internet.',
  },
]

export const THEME_OPTIONS = [
  {
    id: 'coral',
    label: 'Rosa Coral (Plan de Salud)',
    bgGradient: DEFAULT_BANNER_GRADIENT,
    colorClass: 'bg-red-500',
  },
  {
    id: 'blue',
    label: 'Azul Cobalto (Tienda / Oferta)',
    bgGradient: 'from-blue-50/70 via-blue-50/40 to-indigo-50/30',
    colorClass: 'bg-blue-500',
  },
  {
    id: 'emerald',
    label: 'Verde Esmeralda (Salud & Chequeo)',
    bgGradient: 'from-emerald-50/70 via-emerald-50/40 to-teal-50/30',
    colorClass: 'bg-emerald-500',
  },
  {
    id: 'purple',
    label: 'Púrpura Mágico (Exclusivo)',
    bgGradient: 'from-purple-50/70 via-purple-50/40 to-pink-50/30',
    colorClass: 'bg-purple-500',
  },
]

const CARD_PLACEMENT_LABELS: Record<string, string> = {
  store_header: '🛒 Cabecera de la Tienda de Productos',
  pet_health_card: '🐾 Ficha Médica de Mascota',
  dashboard_owner: '🏠 Inicio del Tutor (Dashboard Banner)',
}

export function getPlacementCardLabel(placement?: string | null): string {
  return (placement && CARD_PLACEMENT_LABELS[placement]) || CARD_PLACEMENT_LABELS.dashboard_owner
}

export function bannerToFormData(banner: PromoBanner): PromoBannerFormData {
  const isPresetDest = DESTINATION_OPTIONS.some(p => p.value === banner.ctaUrl)
  const isPresetImg = IMAGE_OPTIONS.some(p => p.value === banner.imageUrl)

  return {
    title: banner.title,
    subtitle: banner.subtitle,
    tag: banner.tag,
    ctaText: banner.ctaText,
    placementLocation: banner.placementLocation || 'dashboard_owner',
    destinationChoice: isPresetDest ? banner.ctaUrl : 'custom',
    customUrl: isPresetDest ? '' : banner.ctaUrl,
    bgGradient: banner.bgGradient || DEFAULT_BANNER_GRADIENT,
    imageChoice: isPresetImg ? banner.imageUrl || '' : 'custom',
    customImageUrl: isPresetImg ? '' : banner.imageUrl || '',
    iconName: banner.iconName || 'Shield',
  }
}
