// ============================================================
// VetPlatform Platform — Type Definitions
// Modelo Híbrido: Clínicas Veterinarias & Veterinarios Independientes
// ============================================================

export type UserRole = 'superadmin' | 'veterinarian' | 'pet_owner'

// ── Clínicas y Membresías (Modelo Híbrido) ─────────────────────
export type ClinicRole = 'clinic_admin' | 'veterinarian' | 'receptionist'

export interface Clinic {
  id: string
  name: string
  legal_name?: string | null
  tax_id?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  location?: { lat: number; lng: number } | null
  logo_url?: string | null
  is_emergency_24h?: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ClinicMember {
  id: string
  clinic_id: string
  profile_id: string
  role: ClinicRole
  is_active: boolean
  joined_at: string
  clinic?: Clinic
  profile?: Profile
}

// ── Perfil de usuario ─────────────────────────────────────────
export interface Profile {
  id: string
  user_id: string
  role: UserRole
  full_name: string
  email: string
  phone: string | null
  avatar_url: string | null
  is_available?: boolean
  is_tester?: boolean
  location?: { lat: number; lng: number } | null
  abrupt_cancellations?: number
  gender?: string | null
  created_at: string
  // Onboarding Wizard state
  onboarding_step?:        number
  onboarding_completed?:   boolean
  review_status?:          VetReviewStatus
  review_note?:            string | null
  // Identity
  id_number?:              string | null
  license_number?:         string | null
  university?:             string | null
  experience_years?:       number | null
  // Profile enrichment
  bio?:                    string | null
  signature_url?:          string | null
  // Documents (URLs privadas en Storage)
  identity_doc_url?:       string | null
  identity_doc_back_url?:  string | null
  selfie_url?:             string | null
  degree_url?:             string | null
  college_cert_url?:       string | null
  timezone?:               string | null
}

export type VetOnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
export type VetReviewStatus = 'draft' | 'pending_review' | 'approved' | 'rejected'

export interface VetOnboardingData {
  // Paso 2
  full_name?: string
  phone?: string
  university?: string
  specialty?: string
  experience_years?: number
  license_number?: string
  // Paso 3
  id_number?: string
  identity_doc_url?: string
  identity_doc_back_url?: string
  selfie_url?: string
  // Paso 4
  degree_url?: string
  college_cert_url?: string
  // Paso 7
  avatar_url?: string
  bio?: string
  // Paso 8
  signature_url?: string
}

// ── Veterinario independiente ─────────────────────────────────
export interface IndependentVet {
  id: string        // profiles.id
  user_id: string
  full_name: string
  avatar_url: string | null
  email: string
  phone: string | null
  specialty?: string | null
  location?: { lat: number; lng: number } | null
  is_available?: boolean
  created_at?: string
}

// ── Mascotas ──────────────────────────────────────────────────
export type PetSpecies = 'dog' | 'cat' | 'bird' | 'rabbit' | 'other'

export interface Pet {
  id: string
  owner_id: string
  name: string
  species: PetSpecies
  breed: string | null
  birth_date: string | null
  weight: number | null
  gender: 'male' | 'female'
  neutered: boolean
  microchip: string | null
  photo_url: string | null
  /** Optional banner shown behind the circular avatar on the pet
   *  profile (Facebook-style). NULL → default coral gradient. */
  cover_photo_url: string | null
  notes: string | null
  is_active?: boolean
  /** Veterinario responsable de la mascota. NULL = sin asignar */
  assigned_vet_id?: string | null
  created_at: string
}

// Veterinario asociado — relación directa, sin clínica
export interface AssociatedVet {
  id: string
  user_id: string
  full_name: string
  avatar_url: string | null
  phone: string | null
  email: string
}

// ── Registros clínicos ─────────────────────────────────────────
export interface Medication {
  name: string
  dose: string
  route?: string
  frequency: string
  duration: string
}

export interface Vaccine {
  name: string
  lot: string
  next_date: string
  expiration_date?: string
  dose_type?: string
}

// Re-export computed vaccine types (canonical definition is in src/lib/vaccines.ts)
export type { VaccineStatus, VaccineRow, VaccineRows, VaccineAlerts } from '@/lib/vaccines'

export interface PhysicalExam {
  weight: string
  temperature: string
  heart_rate: string
  respiratory_rate: string
  general_state: string
  mucous: string
  hydration: string
  lymph_nodes: string
  cardiovascular: string
  respiratory: string
  digestive: string
  musculoskeletal: string
  skin: string
  other: string
}

export interface MedicalRecord {
  id: string
  pet_id: string
  vet_id: string
  visit_date: string
  visit_type?: string
  reason: string
  diagnosis: string | null
  prognosis?: string | null
  treatment: string | null
  medications: Medication[]
  vaccines?: Vaccine[]
  physical_exam?: PhysicalExam | null
  notes: string | null
  next_visit: string | null
  is_published?: boolean
  created_at: string
}

export interface PetFile {
  id: string
  pet_id: string
  file_name: string
  file_type: string
  file_size: number
  mime_type: string
  file_path?: string
  notes: string | null
  category: string
  created_at: string
}

export interface PetFileWithUrl extends Omit<PetFile, 'file_path'> {
  file_path: string
  publicUrl: string
}

export interface Observation {
  id: string
  content: string
  created_at: string
  file_id: string | null
  file_name: string | null
  mime_type: string | null
  kind: 'note' | 'photo' | 'document'
}

// ── Citas ─────────────────────────────────────────────────────
export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'expired'

// Terminal states an appointment can never leave once reached (except via
// the explicit superadmin repair path — see PATCH /api/appointments/[id]).
// Shared so every route gating on "is this appointment finished" agrees on
// the same set instead of maintaining parallel local copies.
export const TERMINAL_APPOINTMENT_STATUSES: AppointmentStatus[] = ['cancelled', 'completed', 'expired']

export interface Appointment {
  id: string
  pet_id: string
  owner_id: string
  vet_id: string | null
  clinic_id?: string | null
  appointment_date: string
  appointment_time: string
  reason: string
  status: AppointmentStatus
  duration: number
  notes: string | null
  cancellation_reason: string | null
  is_virtual: boolean
  /** 'inmediata' (immediate / now) or 'programada' (scheduled). */
  appointment_type: string | null
  modality: string | null
  created_at: string
  vet_joined?: boolean
  owner_joined?: boolean
}

// ── Telemedicina (Sesiones de Videollamada Desacopladas) ───────
export interface TelehealthSession {
  id: string
  appointment_id: string
  booking_id?: string
  room_name?: string | null
  room_url?: string | null
  modality: 'presencial' | 'videollamada'
  is_virtual: boolean
  vet_joined: boolean
  owner_joined: boolean
  vet_joined_at?: string | null
  owner_joined_at?: string | null
  session_status: 'waiting_participants' | 'in_progress' | 'ended' | 'failed'
  call_duration_seconds?: number
  created_at: string
  updated_at: string
}

// ── Agendamiento & Slots (Contexto Desacoplado de Bookings) ─────
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'expired'
export type BookingType = 'inmediata' | 'programada'
export type BookingModality = 'presencial' | 'videollamada'

export interface Booking {
  id: string
  owner_id: string
  vet_id: string | null
  pet_id: string
  clinic_id?: string | null
  booking_date: string
  booking_time: string
  duration_minutes: number
  booking_type: BookingType
  modality: BookingModality
  is_virtual: boolean
  status: BookingStatus
  cancellation_reason?: string | null
  created_at: string
  updated_at: string
}

// ── Expediente Clínico (Contexto Desacoplado de Consultations) ──
export type ConsultationStatus = 'draft' | 'in_progress' | 'completed' | 'cancelled'

export interface Consultation {
  id: string
  booking_id: string
  pet_id: string
  vet_id: string | null
  reason: string
  notes?: string | null
  status: ConsultationStatus
  created_at: string
  updated_at: string
}

// ── Invitaciones (Veterinario → Tutor) ───────────────────────
export interface Invitation {
  id: string
  vet_id?: string | null
  email: string
  role: UserRole
  token: string
  expires_at: string
  used_at: string | null
  created_by: string
  created_at: string
}

// ── Hábitos ───────────────────────────────────────────────────
export interface HabitLog {
  id: string
  pet_id: string
  date: string
  category: 'diet' | 'exercise' | 'medication' | 'behavior'
  value: string
  notes: string | null
  created_at: string
}

// ── Directorio ────────────────────────────────────────────────
// Las clínicas como entidad ya no existen. El directorio muestra vets independientes.

export type CareRequestStatus = 'pending' | 'accepted' | 'rejected' | 'blocked'

export interface DirectoryVet {
  id: string
  full_name: string
  avatar_url: string | null
  email?: string
  phone?: string | null
  specialty?: string | null
  location?: { lat: number; lng: number } | null
  is_available?: boolean
}

export interface CareRequest {
  id: string
  requester_id: string
  pet_name: string | null
  pet_species: string | null
  reason: string | null
  preferred_vet_id: string | null
  status: CareRequestStatus
  rejection_note: string | null
  created_at: string
  responded_at: string | null
  retry_after: string | null
}

// ── Query result shapes (Supabase join returns) ────────────────

/** Pet summary for search dropdowns */
export type PetSummary = Pick<Pet, 'id' | 'name' | 'species' | 'breed' | 'weight' | 'photo_url'> & {
  profiles?: { full_name: string } | null
}

/** Pet with owner profile, used in vet pet lists */
export interface PetWithOwner extends Pet {
  profiles: { full_name: string; email: string; phone?: string | null } | null
}

/** Medical record with pet and vet info, used in vet lists */
export interface RecordListItem {
  id: string
  pet_id: string
  vet_id: string
  visit_date: string
  visit_type: string
  reason: string
  diagnosis: string | null
  next_visit: string | null
  created_at: string
  pets: { id: string; name: string; species: string } | null
  profiles: { full_name: string } | null
}

/** Medical record with vet info, used in owner history view */
export interface RecordWithVet {
  id: string
  visit_date: string
  visit_type?: string
  reason: string
  diagnosis?: string | null
  treatment?: string | null
  notes?: string | null
  next_visit?: string | null
  profiles: { full_name: string } | null
  vaccines?: Vaccine[]
}

/** Appointment with limited fields for owner view */
export type AppointmentSummary = Pick<
  Appointment,
  'id' | 'appointment_date' | 'appointment_time' | 'reason' |
  'status' | 'is_virtual' | 'notes' | 'cancellation_reason' |
  'appointment_type' | 'modality' | 'created_at'
>

/** Appointment with pet and owner relations, used in vet calendar */
export interface AppointmentWithRelations extends Appointment {
  pets: { name: string; species: string } | null
  profiles: { full_name: string; email: string } | null
}

/** Invitation with optional pet reference */
export interface InvitationWithPet extends Invitation {
  pets?: { name: string } | null
}

/** Pet with next scheduled visit, used in owner dashboard */
export interface PetWithNextVisit extends Pet {
  nextVisit: string | null
}

// ── Marketplace (productos independientes de clínica) ─────────
export interface Product {
  id: string
  name: string
  description: string | null
  price: number
  original_price?: number | null
  image_url: string | null
  images?: string[]
  category: string
  species: 'dog' | 'cat' | 'bird' | 'rabbit' | 'other'
  item_type?: 'product' | 'service'
  vet_id?: string | null
  badge: string | null
  is_active: boolean
  stock_quantity?: number
  views_count?: number
  created_at: string
  updated_at: string
}

export interface ProductReview {
  id: string
  product_id: string
  profile_id: string
  rating: number
  comment: string | null
  created_at: string
  profiles?: {
    full_name: string
    email: string
  } | null
}

// ── Recetas Electrónicas (Prescriptions) ──────────────────────
export interface Prescription {
  id: string
  pet_id: string
  vet_id: string
  appointment_id: string | null
  medications: Medication[]
  diet_instructions: string | null
  general_notes: string | null
  created_at: string
}

export interface PrescriptionScan {
  id: string
  prescription_id: string
  scanned_at: string
  ip_address: string | null
  user_agent: string | null
  dispensed: boolean
  dispensed_at: string | null
  notes: string | null
}

// ── Red de Equipo de Veterinarios (Vet Team) ─────────────────
export interface VetInvitation {
  id: string
  inviter_id: string
  token: string
  status: 'pending' | 'accepted'
  created_at: string
}

export interface VetTeamMember {
  id: string
  owner_vet_id: string
  member_vet_id: string
  created_at: string
}

// ── Ubicaciones en Vivo (Live Locations) ─────────────────────
export interface VetLiveLocation {
  vet_id: string
  live_location: { lat: number; lng: number }
  is_active: boolean
}

// ── Tips de Salud (Health Tips) ──────────────────────────────
export interface HealthTip {
  id: string
  title: string
  content: string
}

// ── Banners Promocionales / Publicidad ─────────────────────────
export interface PromoBanner {
  id: string
  title: string
  subtitle: string
  tag: string
  ctaText: string
  ctaUrl: string
  imageUrl?: string | null
  isActive: boolean
  bgGradient?: string | null
  iconName?: string | null
  placementLocation?: string | null
  orderIndex?: number
  viewsCount?: number
  clicksCount?: number
  createdAt?: string
}
// ── Facturación & Recibos ────────────────────────────────────
export type InvoiceStatus = 'pending' | 'paid' | 'cancelled'

export interface InvoiceItem {
  id: string
  invoice_id?: string
  description?: string
  service_name?: string
  unit_price: number | string
  quantity: number
  total?: number | string
  total_price?: number | string
  item_type?: 'service' | 'product' | string
}

export interface Invoice {
  id: string
  appointment_id?: string | null
  vet_id?: string
  clinic_id?: string | null
  invoice_number?: number | null
  status: InvoiceStatus
  subtotal: number | string
  tax_amount: number | string
  total: number | string
  created_at: string
  updated_at?: string
  items?: InvoiceItem[]
  invoice_items?: InvoiceItem[]
  appointments?: {
    id?: string
    pets?: { name: string; species: string; breed?: string | null; photo_url?: string } | null
    profiles?: { full_name: string; avatar_url?: string; email?: string } | null
  } | null
  profiles?: {
    full_name: string
    email?: string
    phone?: string | null
  } | null
}
