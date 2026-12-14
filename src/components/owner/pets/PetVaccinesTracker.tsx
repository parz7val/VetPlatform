'use client'

import { ShieldCheck, Shield, Info, Plus } from 'lucide-react'
import VaccineAlertBanner from '@/components/shared/VaccineAlertBanner'
import type { PetVaccinesTrackerProps } from './vaccines/types'
import { useVaccineTracker } from './vaccines/useVaccineTracker'
import VaccineRowItem from './vaccines/components/VaccineRowItem'
import VaccineChoiceModal from './vaccines/components/VaccineChoiceModal'
import AddVaccineModal from './vaccines/components/AddVaccineModal'
import './vaccines/vaccines.css'

export type { PetVaccinesTrackerProps }

export default function PetVaccinesTracker({
  records,
  species,
  petId,
  initialRows,
  vaccineAlerts: initialAlerts,
}: PetVaccinesTrackerProps) {
  const {
    currentAlerts,
    activeTab,
    setActiveTab,
    displayedRows,
    expandedRow,
    handleToggleExpand,
    handleApplyClick,
    openAddForm,
    showChoiceModal,
    pendingVaccineName,
    setShowChoiceModal,
    handleBookAppointment,
    handleRegisterDirectly,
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
  } = useVaccineTracker({
    records,
    species,
    petId,
    initialRows,
    initialAlerts,
  })

  return (
    <div className="pet-vaccines-tracker vp-card relative">
      <div className="tracker-header">
        <h3 className="tracker-title">Vacunas</h3>
        <div className="tracker-help">
          <span className="tracker-help-text">Según raza y edad</span>
          <Info size={14} className="tracker-help-icon" />
        </div>
      </div>

      {/* Vaccine Alert Banner */}
      <div className="mb-4">
        <VaccineAlertBanner alerts={currentAlerts} />
      </div>

      {/* Tabs */}
      <div className="tracker-tabs">
        <button
          className={`tracker-tab-btn ${activeTab === 'obligatory' ? 'active' : ''}`}
          onClick={() => setActiveTab('obligatory')}
          type="button"
        >
          <ShieldCheck size={15} />
          <span>Obligatorias</span>
        </button>
        <button
          className={`tracker-tab-btn ${activeTab === 'recommended' ? 'active' : ''}`}
          onClick={() => setActiveTab('recommended')}
          type="button"
        >
          <Shield size={15} />
          <span>Recomendadas</span>
        </button>
      </div>

      {/* Table List */}
      <div className="tracker-table-container">
        {displayedRows.length === 0 ? (
          <div className="tracker-empty">
            <p>No se encontraron vacunas registradas en esta categoría.</p>
          </div>
        ) : (
          <table className="tracker-table">
            <thead>
              <tr>
                <th align="left">Vacuna</th>
                <th align="left">Estado</th>
                <th align="left">Próxima Dosis</th>
                <th align="right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row) => (
                <VaccineRowItem
                  key={row.name}
                  row={row}
                  isExpanded={expandedRow === row.name}
                  onToggleExpand={handleToggleExpand}
                  onApplyClick={handleApplyClick}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Custom Vaccine Button */}
      <div className="flex justify-center mt-2.5 mb-2.5">
        <button
          onClick={openAddForm}
          className="vp-btn vp-btn-ghost w-full justify-center py-2 text-xs gap-1.5 font-bold border-dashed border border-slate-350 hover:bg-slate-50 transition-colors cursor-pointer"
          type="button"
        >
          <Plus size={13} strokeWidth={2.5} />
          Registrar otra vacuna
        </button>
      </div>

      <div className="tracker-footer">
        <Info size={13} className="footer-icon" />
        <span className="footer-text">
          Toca en &quot;Aplicar&quot; para registrar la dosis en el historial de tu mascota.
        </span>
      </div>

      {/* Choice Modal */}
      <VaccineChoiceModal
        isOpen={showChoiceModal}
        vaccineName={pendingVaccineName}
        onClose={() => setShowChoiceModal(false)}
        onBookAppointment={handleBookAppointment}
        onRegisterDirectly={handleRegisterDirectly}
      />

      {/* Add / Apply Vaccine Modal */}
      <AddVaccineModal
        isOpen={showAddForm}
        selectedVaccine={selectedVaccine}
        formName={formName}
        setFormName={setFormName}
        formAppliedDate={formAppliedDate}
        setFormAppliedDate={setFormAppliedDate}
        formNextDate={formNextDate}
        setFormNextDate={setFormNextDate}
        formLot={formLot}
        setFormLot={setFormLot}
        submitting={submitting}
        error={error}
        onClose={() => setShowAddForm(false)}
        onSubmit={handleFormSubmit}
      />
    </div>
  )
}
