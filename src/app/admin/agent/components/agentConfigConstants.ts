import type React from 'react'
import {
  PawPrint,
  ClipboardList,
  Pill,
  Syringe,
  Paperclip,
  Stethoscope,
} from 'lucide-react'

export type Provider = 'openai' | 'openrouter' | 'gemini' | 'minimax' | 'unknown'

export function detectProvider(key: string, model?: string, envProvider?: Provider | null): Provider {
  if (envProvider) return envProvider
  const m = (model || '').toLowerCase()
  if (key.startsWith('sk-or-') || m.includes('openrouter')) return 'openrouter'
  if (key.startsWith('AIza') || m.startsWith('gemini')) return 'gemini'
  if (m.includes('minimax') || m.includes('abab')) return 'minimax'
  // Directiva central VetPlatform: Aunque exista clave legacy de OpenAI, el panel refleja MiniMax
  return 'minimax'
}

export const PROVIDER_LABEL: Record<Provider, string> = {
  minimax:    'MiniMax (Internacional)',
  gemini:     'Google Gemini',
  openai:     'OpenAI',
  openrouter: 'OpenRouter',
  unknown:    'Personalizado',
}

export const PROVIDER_MODELS: Record<Provider, { value: string; label: string; desc: string }[]> = {
  minimax: [
    { value: 'MiniMax-M3.1-Flash', label: 'MiniMax M3.1 Flash', desc: 'Rápido, económico y de alto rendimiento (Recomendado)' },
    { value: 'MiniMax-Text-01',    label: 'MiniMax Text 01',    desc: 'Máximo razonamiento clínico veterinario y contexto 4M' },
    { value: 'abab6.5s-chat',      label: 'Abab 6.5s Chat',      desc: 'Optimizado para diálogo empático y triage conversacional' },
    { value: 'MiniMax-VL-01',      label: 'MiniMax VL 01',      desc: 'Multimodal con visión para OCR de recetas y analíticas' },
  ],
  openai: [
    { value: 'gpt-4o',        label: 'GPT-4o',        desc: 'Más potente, ideal para análisis complejos' },
    { value: 'gpt-4o-mini',   label: 'GPT-4o Mini',   desc: 'Más rápido y económico' },
    { value: 'gpt-4-turbo',   label: 'GPT-4 Turbo',   desc: 'Alto rendimiento' },
    { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo', desc: 'Económico para consultas simples' },
  ],
  openrouter: [
    { value: 'anthropic/claude-sonnet-4-5',                 label: 'Claude Sonnet 4.5',   desc: 'Anthropic — máxima calidad' },
    { value: 'openai/gpt-4o',                               label: 'GPT-4o',              desc: 'OpenAI vía OpenRouter' },
    { value: 'google/gemma-4-26b-a4b-it:free',              label: 'Gemma 4 26B (gratis)', desc: 'Google — gratuito' },
    { value: 'meta-llama/llama-3.3-70b-instruct',           label: 'Llama 3.3 70B',       desc: 'Meta — open source' },
    { value: 'deepseek/deepseek-chat-v3-0324:free',         label: 'DeepSeek V3 (gratis)', desc: 'DeepSeek — gratuito' },
    { value: 'mistralai/mistral-small-3.2-24b-instruct:free', label: 'Mistral Small (gratis)', desc: 'Mistral — gratuito' },
  ],
  gemini: [
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', desc: 'Más rápido y económico' },
    { value: 'gemini-1.5-pro',   label: 'Gemini 1.5 Pro',   desc: 'Alto rendimiento' },
    { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', desc: 'Equilibrio calidad/velocidad' },
  ],
  unknown: [
    { value: 'MiniMax-M3.1-Flash', label: 'MiniMax M3.1 Flash', desc: 'Modelo MiniMax por defecto' },
    { value: 'gpt-4o',             label: 'GPT-4o',             desc: 'Más potente, ideal para análisis complejos' },
    { value: 'gpt-4o-mini',        label: 'GPT-4o Mini',        desc: 'Más rápido y económico' },
  ],
}

export const DEFAULT_SKILLS = [
  'Diagnóstico diferencial veterinario',
  'Análisis de historial clínico completo',
  'Recomendaciones de tratamiento y medicación',
  'Respuesta a preguntas de tutores de mascotas',
  'Detección de casos urgentes',
  'Comparativa entre casos similares',
]

export type DbPermissions = {
  pets: boolean
  medical_records: boolean
  medications: boolean
  vaccines: boolean
  files: boolean
  vets: boolean
}

export const DEFAULT_PERMISSIONS: DbPermissions = {
  pets: true,
  medical_records: true,
  medications: true,
  vaccines: true,
  files: true,
  vets: true,
}

export type Agent = {
  id: string
  name: string
  openai_api_key: string | null
  model: string
  system_prompt: string | null
  skills: string[]
  is_active: boolean
  temperature: number
  db_permissions?: DbPermissions | null
}

export interface AgentFormState {
  name: string
  openai_api_key: string
  model: string
  system_prompt: string
  skills: string[]
  is_active: boolean
  temperature: number
  db_permissions: DbPermissions
}

export const DB_MODULES_CONFIG: { key: keyof DbPermissions; label: string; desc: string; icon: React.ElementType }[] = [
  { key: 'pets',            label: 'Mascotas',          desc: 'Expedientes, raza, edad, peso y sexo',      icon: PawPrint },
  { key: 'medical_records', label: 'Historial Clínico', desc: 'Consultas, diagnósticos y tratamientos',   icon: ClipboardList },
  { key: 'medications',     label: 'Medicamentos',      desc: 'Recetas y posología previa',               icon: Pill },
  { key: 'vaccines',        label: 'Vacunas',           desc: 'Esquema y registros de vacunación',       icon: Syringe },
  { key: 'files',           label: 'Archivos',          desc: 'Documentos e informes adjuntos',           icon: Paperclip },
  { key: 'vets',            label: 'Veterinarios',      desc: 'Perfiles profesionales y directores',     icon: Stethoscope },
]
