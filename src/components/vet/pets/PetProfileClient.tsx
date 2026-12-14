'use client'

import React, { useState, useMemo } from 'react'
import type { MedicalRecord, Prescription, PetWithOwner, VaccineRows, VaccineAlerts } from '@/types'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import {
  getAgeLabel,
  calculateVitalsHistory,
  calculateWeightTrend,
  evaluateVitalsStatus,
  generateDynamicAlerts,
} from '@/lib/pet-profile/vitals-calculator'
import { isVideo } from '@/lib/media/mimeSniffer'

import PetProfileHeader from './PetProfileHeader'
import PetOverviewTab from './profile-tabs/PetOverviewTab'
import PetMedicalHistoryTab from './profile-tabs/PetMedicalHistoryTab'
import PetPrescriptionsTab from './profile-tabs/PetPrescriptionsTab'
import PetVitalsTab from './profile-tabs/PetVitalsTab'
import PetMediaTab from './profile-tabs/PetMediaTab'
import PetDocumentsTab from './profile-tabs/PetDocumentsTab'
import PetChatTab from './profile-tabs/PetChatTab'

interface PetProfileClientProps {
  petId: string
  pet: PetWithOwner
  records: (MedicalRecord & { profiles: { full_name: string } | null })[]
  appointments: any[]
  prescriptions: (Prescription & { profiles: { full_name: string } | null })[]
  initialPhotos: any[]
  initialDocs: any[]
  initialActiveTab?: 'resumen' | 'historial' | 'recetas' | 'constantes' | 'fotos' | 'documentos' | 'chat'
  vaccineRows: VaccineRows
  vaccineAlerts: VaccineAlerts
  nowMs: number
}

export default function PetProfileClient({
  petId,
  pet,
  records: dbRecords,
  appointments,
  prescriptions: dbPrescriptions,
  initialPhotos: dbPhotos,
  initialDocs: dbDocs,
  initialActiveTab,
  vaccineRows: initialVaccineRows,
  nowMs
}: PetProfileClientProps) {
  const [activeTab, setActiveTab] = useState<'resumen' | 'historial' | 'recetas' | 'constantes' | 'fotos' | 'documentos' | 'chat'>(initialActiveTab ?? 'resumen')
  const nowTime = nowMs

  const records = useMemo(() => dbRecords ?? [], [dbRecords])
  const prescriptions = useMemo(() => dbPrescriptions ?? [], [dbPrescriptions])
  const [photos, setPhotos] = useState<any[]>(() => dbPhotos ?? [])
  const [docs, setDocs] = useState<any[]>(() => dbDocs ?? [])

  // Sub-tabs settings
  const [selectedPrescription, setSelectedPrescription] = useState<any>(prescriptions[0] ?? null)
  const [prescriptionTab, setPrescriptionTab] = useState<'activas' | 'historial' | 'todas'>('activas')
  const [vitalsRange, setVitalsRange] = useState<number>(30)
  const [mediaTab, setMediaTab] = useState<'todos' | 'fotos' | 'videos'>('todos')
  const [docTab, setDocTab] = useState<'todos' | 'informes' | 'analisis' | 'imagenes' | 'consentimientos' | 'otros' | 'vacunas'>('todos')
  const [searchHistory, setSearchHistory] = useState('')

  // Upload modal states
  const [, setShowUploadModal] = useState(false)
  const [, setUploadType] = useState<'photo' | 'document'>('document')

  // Chat states
  const [chatTarget, setChatTarget] = useState<'tutor' | 'ai'>('tutor')
  const [aiMessages, setAiMessages] = useState<any[]>([
    { role: 'assistant', content: `¡Hola! Soy tu asistente clínico de IA. Puedo ayudarte con el historial veterinario de ${pet.name}.`, time: '12:00' }
  ])
  const [aiLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState([
    { id: '1', role: 'owner', text: `¡Hola! ¿Cómo salió la consulta de ${pet.name} hoy?`, time: '11:20' },
    { id: '2', role: 'vet', text: '¡Hola! Muy bien, ya se lo receté.', time: '11:22' }
  ])
  const [chatInput, setChatInput] = useState('')
  const [chatAttachments, setChatAttachments] = useState<{file: File, base64: string}[]>([])
  const [chatRecording, setChatRecording] = useState(false)

  // Pure calculations
  const vitalsHistory = useMemo(() => calculateVitalsHistory(records), [records])
  const currentVitals = useMemo(() => vitalsHistory[0] ?? { weight: null, temperature: null, heart_rate: null, respiratory_rate: null }, [vitalsHistory])
  const weightTrend = useMemo(() => calculateWeightTrend(vitalsHistory), [vitalsHistory])
  const vitalsStatus = useMemo(() => evaluateVitalsStatus(currentVitals, pet.species), [currentVitals, pet.species])
  const ageLabel = useMemo(() => pet.birth_date ? getAgeLabel(pet.birth_date, new Date(nowTime)) : 'Edad no registrada', [pet.birth_date, nowTime])

  const filteredHistory = useMemo(() => {
    return records.filter((r: any) => {
      const search = searchHistory.toLowerCase().trim()
      if (!search) return true
      return r.reason.toLowerCase().includes(search) || (r.diagnosis && r.diagnosis.toLowerCase().includes(search))
    })
  }, [records, searchHistory])

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((p: any) => {
      const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
      const today = new Date(nowTime)
      today.setHours(0, 0, 0, 0)
      const isActive = expiryDate >= today
      if (prescriptionTab === 'activas' && !isActive) return false
      if (prescriptionTab === 'historial' && isActive) return false
      return true
    })
  }, [prescriptions, prescriptionTab, nowTime])

  const filteredMedia = useMemo(() => {
    return photos.filter((f: any) => {
      const isVid = f.file_type === 'video' || isVideo(f.file_name || '', f.mime_type)
      if (mediaTab === 'fotos') return !isVid
      if (mediaTab === 'videos') return isVid
      return true
    })
  }, [photos, mediaTab])

  const filteredDocs = useMemo(() => {
    return docs.filter((d: any) => {
      if (docTab === 'informes') return d.category === 'Informe'
      if (docTab === 'analisis') return d.category === 'Análisis'
      if (docTab === 'imagenes') return d.category === 'Imagen'
      if (docTab === 'consentimientos') return d.category === 'Consentimiento'
      return true
    })
  }, [docs, docTab])

  const activePrescriptions = useMemo(() => {
    const today = new Date(nowTime)
    today.setHours(0, 0, 0, 0)
    return prescriptions.filter((p: any) => getPrescriptionExpiryDate(p.created_at, p.medications) >= today)
  }, [prescriptions, nowTime])

  const activePrescriptionsCount = activePrescriptions.length

  const activeMedications = useMemo(() => {
    const meds: any[] = []
    activePrescriptions.forEach(p => {
      p.medications?.forEach((m: any) => meds.push({ prescriptionId: p.id, createdAt: p.created_at, ...m }))
    })
    return meds
  }, [activePrescriptions])

  const dynamicAlerts = useMemo(() => generateDynamicAlerts(initialVaccineRows, activePrescriptions, nowTime), [initialVaccineRows, activePrescriptions, nowTime])

  const petAllergies = useMemo(() => {
    if (!pet.notes) return null
    if (pet.notes.toLowerCase().includes('alergia')) return 'Ver en observaciones'
    return null
  }, [pet.notes])

  const nextAppt = useMemo(() => {
    if (!appointments || appointments.length === 0) return null
    return appointments[0] ?? null
  }, [appointments])

  // Chat handlers
  const toggleChatRecording = () => setChatRecording(prev => !prev)

  const handleChatFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      Array.from(e.target.files).forEach(file => {
        const reader = new FileReader()
        reader.onloadend = () => setChatAttachments(p => [...p, { file, base64: reader.result as string }])
        reader.readAsDataURL(file)
      })
    }
  }

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    const inputVal = chatInput.trim()
    setChatInput('')
    const timeStr = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`

    if (chatTarget === 'tutor') {
      setChatMessages(prev => [...prev, { id: String(prev.length + 1), role: 'vet', text: inputVal, time: timeStr }])
    } else {
      setAiMessages(prev => [...prev, { role: 'user', content: inputVal, time: timeStr }])
    }
  }

  const handleDeleteFile = async (id: string, type: 'photo' | 'document') => {
    try {
      await fetch(`/api/files/${id}`, { method: 'DELETE' })
    } catch (err) {
      console.error('Error deleting file from server:', err)
    }
    if (type === 'photo') setPhotos(prev => prev.filter(p => p.id !== id))
    else setDocs(prev => prev.filter(d => d.id !== id))
  }

  return (
    <div className="space-y-5" style={{ fontFamily: 'var(--vp-font-body)' }}>
      {/* ── Patient Header ── */}
      <PetProfileHeader
        petId={petId}
        pet={pet}
        ageLabel={ageLabel}
        currentVitals={currentVitals}
        weightTrend={weightTrend}
        vitalsStatus={vitalsStatus}
        activePrescriptionsCount={activePrescriptionsCount}
        petAllergies={petAllergies}
        nextAppt={nextAppt}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* ── Active Tab Content ── */}
      {activeTab === 'resumen' && (
        <PetOverviewTab
          petId={petId}
          pet={pet}
          records={records}
          photos={photos}
          prescriptions={prescriptions}
          activeMedications={activeMedications}
          dynamicAlerts={dynamicAlerts}
          chatTarget={chatTarget}
          setChatTarget={setChatTarget}
          chatMessages={chatMessages}
          aiMessages={aiMessages}
          aiLoading={aiLoading}
          chatInput={chatInput}
          setChatInput={setChatInput}
          sendChatMessage={sendChatMessage}
          setActiveTab={setActiveTab}
        />
      )}

      {activeTab === 'historial' && (
        <PetMedicalHistoryTab
          petId={petId}
          filteredHistory={filteredHistory}
          searchHistory={searchHistory}
          setSearchHistory={setSearchHistory}
        />
      )}

      {activeTab === 'recetas' && (
        <PetPrescriptionsTab
          petId={petId}
          filteredPrescriptions={filteredPrescriptions}
          prescriptionTab={prescriptionTab}
          setPrescriptionTab={setPrescriptionTab}
          selectedPrescription={selectedPrescription}
          setSelectedPrescription={setSelectedPrescription}
        />
      )}

      {activeTab === 'constantes' && (
        <PetVitalsTab
          vitalsHistory={vitalsHistory}
          vitalsRange={vitalsRange}
          setVitalsRange={setVitalsRange}
        />
      )}

      {activeTab === 'fotos' && (
        <PetMediaTab
          filteredMedia={filteredMedia}
          mediaTab={mediaTab}
          setMediaTab={setMediaTab}
          setShowUploadModal={setShowUploadModal}
          setUploadType={setUploadType}
          handleDeleteFile={handleDeleteFile}
        />
      )}

      {activeTab === 'documentos' && (
        <PetDocumentsTab
          filteredDocs={filteredDocs}
          docTab={docTab}
          setDocTab={setDocTab}
          setShowUploadModal={setShowUploadModal}
          setUploadType={setUploadType}
          handleDeleteFile={handleDeleteFile}
        />
      )}

      {activeTab === 'chat' && (
        <PetChatTab
          petId={petId}
          pet={pet}
          chatTarget={chatTarget}
          setChatTarget={setChatTarget}
          chatMessages={chatMessages}
          aiMessages={aiMessages}
          aiLoading={aiLoading}
          chatInput={chatInput}
          setChatInput={setChatInput}
          sendChatMessage={sendChatMessage}
          chatRecording={chatRecording}
          toggleChatRecording={toggleChatRecording}
          chatAttachments={chatAttachments}
          handleChatFileChange={handleChatFileChange}
        />
      )}
    </div>
  )
}
