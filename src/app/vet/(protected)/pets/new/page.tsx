'use client'

import React, { useState } from 'react'
import BackLink from '@/components/shared/BackLink'
import PageHeader from '@/components/shared/PageHeader'
import TutorSearchWidget from '@/components/vet/pets/TutorSearchWidget'
import RecentAppointmentsWidget from '@/components/vet/pets/RecentAppointmentsWidget'
import OriginalPetCreationForm from './OriginalPetCreationForm'

export default function NewPetPage() {
  const [showManualForm, setShowManualForm] = useState(false)
  const [prefilledEmail, setPrefilledEmail] = useState('')

  if (showManualForm) {
    return (
      <div className="max-w-2xl mx-auto py-6 px-4">
        <OriginalPetCreationForm 
          prefilledEmail={prefilledEmail} 
          onCancel={() => setShowManualForm(false)} 
        />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Breadcrumbs */}
      <div style={{ marginBottom: 16 }}>
        <BackLink 
          fallbackHref="/vet/patients" 
          fallbackLabel="← Pacientes" 
          style={{ fontSize: '0.75rem', display: 'inline-block', color: 'var(--vp-muted)', textDecoration: 'none' }} 
        />
      </div>

      <PageHeader
        title="Onboarding de Pacientes"
        subtitle="Conecta al veterinario con tutores existentes o citas recientes para evitar la duplicidad de datos."
        actions={
          <button
            onClick={() => {
              setPrefilledEmail('')
              setShowManualForm(true)
            }}
            className="btn-vp px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-vp-coral hover:bg-vp-coral-dark transition"
          >
            Registrar Paciente Manualmente
          </button>
        }
      />

      {/* Grid de Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Widget 1: Buscador de Tutores (Izquierda) */}
        <div 
          className="lg:col-span-7 bg-white rounded-2xl border p-6 shadow-sm" 
          style={{ borderColor: 'var(--vp-border)' }}
        >
          <TutorSearchWidget 
            onRegisterManually={(email) => {
              setPrefilledEmail(email)
              setShowManualForm(true)
            }} 
          />
        </div>

        {/* Widget 2: Historial Clínico de Vinculación Rápida (Derecha) */}
        <div 
          className="lg:col-span-5 bg-white rounded-2xl border p-6 shadow-sm" 
          style={{ borderColor: 'var(--vp-border)' }}
        >
          <RecentAppointmentsWidget />
        </div>
      </div>
    </div>
  )
}
