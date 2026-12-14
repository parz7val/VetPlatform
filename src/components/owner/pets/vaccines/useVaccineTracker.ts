'use client'

import { useState, useEffect, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { RecordWithVet, VaccineRows, VaccineAlerts } from '@/types'
import { computeVaccineRows, getVaccineAlerts } from '@/lib/vaccines'
import { getLocalDateString } from '@/lib/utils/time'
import type { VaccineTabType } from './types'

interface UseVaccineTrackerProps {
  records: RecordWithVet[]
  species: string
  petId: string
  initialRows: VaccineRows
  initialAlerts: VaccineAlerts
}

export function useVaccineTracker({
  records,
  species,
  petId,
  initialRows,
  initialAlerts,
}: UseVaccineTrackerProps) {
  const router = useRouter()

  // localRecords para optimistic updates tras POST de vacuna
  const [localRecords, setLocalRecords] = useState<RecordWithVet[]>(records)
  // Rows y alertas: inician con los valores del servidor
  const [currentRows, setCurrentRows] = useState<VaccineRows>(initialRows)
  const [currentAlerts, setCurrentAlerts] = useState<VaccineAlerts>(initialAlerts)

  // Sincronizar estado local si cambian las props (ej: al cambiar de mascota)
  useEffect(() => {
    setLocalRecords(records)
  }, [records])

  useEffect(() => {
    setCurrentRows(initialRows)
  }, [initialRows])

  useEffect(() => {
    setCurrentAlerts(initialAlerts)
  }, [initialAlerts])

  const [activeTab, setActiveTab] = useState<VaccineTabType>('obligatory')
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  // Modal / Form States
  const [showAddForm, setShowAddForm] = useState(false)
  const [showChoiceModal, setShowChoiceModal] = useState(false)
  const [pendingVaccineName, setPendingVaccineName] = useState('')
  const [selectedVaccine, setSelectedVaccine] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Form Fields
  const [formName, setFormName] = useState('')
  const [formAppliedDate, setFormAppliedDate] = useState(() => getLocalDateString())
  const [formNextDate, setFormNextDate] = useState('')
  const [formLot, setFormLot] = useState('')

  const displayedRows = activeTab === 'obligatory' ? currentRows.obligatory : currentRows.recommended

  const handleToggleExpand = (vaccineName: string) => {
    setExpandedRow(prev => (prev === vaccineName ? null : vaccineName))
  }

  const handleApplyClick = (vaccineName: string) => {
    setPendingVaccineName(vaccineName)
    setShowChoiceModal(true)
  }

  const openApplyForm = (vaccineName: string) => {
    setFormName(vaccineName)
    setFormAppliedDate(getLocalDateString())
    setFormNextDate('')
    setFormLot('')
    setError('')
    setSelectedVaccine(vaccineName)
    setShowAddForm(true)
  }

  const openAddForm = () => {
    setFormName('')
    setFormAppliedDate(getLocalDateString())
    setFormNextDate('')
    setFormLot('')
    setError('')
    setSelectedVaccine(null)
    setShowAddForm(true)
  }

  const handleBookAppointment = () => {
    setShowChoiceModal(false)
    router.push(`/owner/appointments/book?pet=${petId}&reason=Vacuna de ${pendingVaccineName}`)
  }

  const handleRegisterDirectly = () => {
    setShowChoiceModal(false)
    openApplyForm(pendingVaccineName)
  }

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) {
      setError('Escribe el nombre de la vacuna')
      return
    }
    setSubmitting(true)
    setError('')

    try {
      const res = await fetch('/api/owner/vaccines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: petId,
          name: formName.trim(),
          applied_date: formAppliedDate,
          next_date: formNextDate || null,
          lot: formLot.trim(),
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar la vacuna')
      }

      // Optimistic update: agregar el nuevo record y recomputar estado
      const newRecord: RecordWithVet = {
        ...data.record,
        profiles: { full_name: 'Tutor' },
      }
      const updatedRecords = [newRecord, ...localRecords]
      setLocalRecords(updatedRecords)

      // Recompute vaccine rows client-side using the same shared function
      const updatedRows = computeVaccineRows(updatedRecords, species, Date.now())
      const updatedAlerts = getVaccineAlerts(updatedRows)
      setCurrentRows(updatedRows)
      setCurrentAlerts(updatedAlerts)

      setShowAddForm(false)
    } catch (err: any) {
      setError(err.message || 'Error de red')
    } finally {
      setSubmitting(false)
    }
  }

  return {
    currentAlerts,
    activeTab,
    setActiveTab,
    displayedRows,
    expandedRow,
    handleToggleExpand,
    handleApplyClick,
    openAddForm,
    // Choice modal
    showChoiceModal,
    pendingVaccineName,
    setShowChoiceModal,
    handleBookAppointment,
    handleRegisterDirectly,
    // Add / apply modal
    showAddForm,
    selectedVaccine,
    formName,
    setFormName,
    formAppliedDate,
    setFormAppliedDate,
    formNextDate,
    setFormNextDate,
    formLot,
    setFormLot,
    submitting,
    error,
    setShowAddForm,
    handleFormSubmit,
  }
}
