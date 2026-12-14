'use client'

import React, { useEffect } from 'react'
import type { AgendaAppointment, AgendaView } from './types'
import { useAgendaState, toPatientDetail } from './hooks/useAgendaState'
import AgendaHeader from './AgendaHeader'
import PatientDetailPanel from './PatientDetailPanel'
import NewAppointmentModal from './NewAppointmentModal'
import { AgendaDayView } from './components/AgendaDayView'
import { AgendaWeekView } from './components/AgendaWeekView'
import { AgendaMonthView } from './components/AgendaMonthView'
import { AgendaSummaryPanel } from './components/AgendaSummaryPanel'
import './agenda.css'

export interface AgendaHomeProps {
  /** Real appointments fetched server-side, already filtered for the vet */
  appointments: AgendaAppointment[]
  /** Initial view from ?view= query param (defaults to 'day') */
  initialView?: AgendaView
  /** Initial date from ?date= query param (defaults to today) */
  initialDate?: string
}

export default function AgendaHome({
  appointments,
  initialView = 'day',
  initialDate,
}: AgendaHomeProps) {
  const {
    view,
    currentDate,
    selectedId,
    showModal,
    setShowModal,
    statusFilter,
    setStatusFilter,
    selectedAppointment,
    dayAppointments,
    weekDays,
    weekAppointments,
    monthCells,
    monthAppointments,
    metrics,
    handleViewChange,
    handleDateChange,
    handleSelectAppointment,
    handleClosePanel,
    handleNewAppointmentSuccess,
    handleSelectMonthDay,
  } = useAgendaState(appointments, initialView, initialDate)

  // Ensure the page window stays anchored to the top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])

  return (
    <>
      <div className="ag-home">
        {/* Header */}
        <AgendaHeader
          view={view}
          currentDate={currentDate}
          onViewChange={handleViewChange}
          onDateChange={handleDateChange}
          onNewAppointment={() => setShowModal(true)}
        />

        {/* Asymmetric 12-column Grid Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full min-h-0 flex-1">
          {/* Left Column (TimeGrid, Week list, or Month Calendar Grid) - col-span-8 */}
          <div className="order-2 lg:order-1 lg:col-span-8 w-full min-w-0 flex flex-col h-[65vh] lg:h-[calc(100vh-150px)]">
            {view === 'day' && (
              <AgendaDayView
                appointments={dayAppointments}
                selectedId={selectedId}
                onSelectAppointment={handleSelectAppointment}
              />
            )}

            {view === 'week' && (
              <AgendaWeekView
                weekDays={weekDays}
                weekAppointments={weekAppointments}
                selectedId={selectedId}
                onSelectAppointment={handleSelectAppointment}
              />
            )}

            {view === 'month' && (
              <AgendaMonthView
                monthCells={monthCells}
                monthAppointments={monthAppointments}
                currentDate={currentDate}
                onSelectDay={handleSelectMonthDay}
              />
            )}
          </div>

          {/* Right Column (Quick Detail Panel or Summary Metrics Panel) - col-span-4 */}
          <div className="order-1 lg:order-2 lg:col-span-4 w-full min-w-0 h-auto lg:h-[calc(100vh-150px)] flex flex-col min-h-0">
            {selectedAppointment ? (
              <PatientDetailPanel
                patient={toPatientDetail(selectedAppointment)}
                onClose={handleClosePanel}
              />
            ) : (
              <AgendaSummaryPanel
                metrics={metrics}
                statusFilter={statusFilter}
                onToggleStatusFilter={(status) =>
                  setStatusFilter(statusFilter === status ? null : status)
                }
              />
            )}
          </div>
        </div>
      </div>

      {/* New appointment modal */}
      {showModal && (
        <NewAppointmentModal
          onClose={() => setShowModal(false)}
          onSuccess={handleNewAppointmentSuccess}
        />
      )}
    </>
  )
}
