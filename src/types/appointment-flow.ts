export type AppointmentType     = 'inmediata' | 'programada'
export type AppointmentModality = 'presencial' | 'videollamada'

// Business rule encoded in types: Inmediata → videollamada only
export const ALLOWED_MODALITIES: Record<AppointmentType, AppointmentModality[]> = {
  inmediata:  ['videollamada'],
  programada: ['presencial', 'videollamada'],
}

export type VetOption = {
  id:               string
  full_name:        string
  avatar_url:       string | null
  role:             'veterinarian'
  has_availability: boolean
}

export type PetOption = {
  id: string
  name: string
  species: string
  photo_url?: string | null
  clinics: { id: string }[] // keep as empty array for compatibility
  assigned_vet_id?: string | null
}

export type TimeSlot = {
  time:      string   // 'HH:MM'
  available: boolean
}

export type AppointmentFlowState = {
  // Steps: 1=entry 2=pet 3=type 4=modality 5=vet 6=service 7=datetime 8=payment 9=confirm
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

  appointmentType:   AppointmentType | null
  modality:          AppointmentModality | null
  selectedVet:       VetOption | null
  selectedDate:      string | null
  selectedTime:      string | null
  selectedPetId:     string | null
  reason:            string

  ownerPets:         PetOption[]
  availableVets:     VetOption[]
  availableSlots:    TimeSlot[]

  loading:  boolean
  error:    string | null
  sending:  boolean
}

export const INITIAL_FLOW_STATE: AppointmentFlowState = {
  step:              1,
  appointmentType:   null,
  modality:          null,
  selectedVet:       null,
  selectedDate:      null,
  selectedTime:      null,
  selectedPetId:     null,
  reason:            '',
  ownerPets:         [],
  availableVets:     [],
  availableSlots:    [],
  loading:           false,  // no client fetch — data comes from layout
  error:             null,
  sending:           false,
}
