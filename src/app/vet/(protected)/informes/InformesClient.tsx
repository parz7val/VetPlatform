'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { Plus, Search, Calendar, FileText, Activity, ChevronRight, Pill, Sparkles, FileCheck, Stethoscope, CalendarDays, FileCode, Clock, ArrowRight, TrendingUp, TrendingDown, ChevronLeft, ArrowUpRight, AlertTriangle } from 'lucide-react'
import FilterDropdown from '@/components/shared/FilterDropdown'
import PageHeader from '@/components/shared/PageHeader'
import PetAvatar from '@/components/shared/PetAvatar'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import { publishInformeAction } from '@/app/actions/informes'

import AIChatModal from './components/AIChatModal'
import RxAIModal from './components/RxAIModal'
import ReportPreviewModal, { type MedicalRecordItem, type VisitType } from './components/ReportPreviewModal'
import type { InformesDashboardMetrics } from '@/services/vet/informes.service'
import { parseSafeDate, formatDate as formatUtilDate } from '@/lib/utils/date'

type Medication = { name: string; dose?: string; frequency?: string; duration?: string; route?: string }

type PrescriptionItem = {
  id: string
  created_at: string
  medications: Medication[]
  diet_instructions: string | null
  general_notes: string | null
  is_active?: boolean
  pets: {
    name: string
    species: string
    breed?: string | null
    photo_url?: string | null
    owner_id?: string
    profiles?: { full_name: string } | null
  } | null
}

const VISIT_TYPES: Record<VisitType, { label: string; color: string; bg: string }> = {
  consultation: { label: 'General', color: '#3ba99c', bg: 'rgba(59, 169, 156, 0.1)' },
  inmediata:    { label: 'Urgente', color: '#ef4444', bg: '#fee2e2' },
  surgery:      { label: 'Cirugía', color: '#8b5cf6', bg: '#f5f3ff' },
  followup:     { label: 'Control', color: '#06b6d4', bg: '#ecfeff' },
  vaccination:  { label: 'Vacunas', color: '#10b981', bg: '#e6fffa' },
  checkup:      { label: 'Chequeo', color: '#f59e0b', bg: '#fef3c7' },
}

const TEMPLATES = [
  { label: 'Consulta general',  icon: FileText,     type: 'consultation',    desc: 'Borrador estándar de consulta médica básica.' },
  { label: 'Seguimiento',       icon: Clock,        type: 'followup',        desc: 'Evolución de tratamientos o patologías en curso.' },
  { label: 'Alta médica',       icon: FileCheck,    type: 'checkup',         desc: 'Egreso de hospitalización o fin de tratamiento.' },
  { label: 'Informe clínico',   icon: Stethoscope,  type: 'clinical_report', desc: 'Constantes vitales e historial físico.' },
  { label: 'Incapacidad',       icon: CalendarDays, type: 'incapacity',      desc: 'Cuidados recomendados en casa.' },
  { label: 'Oficios / Otros',   icon: FileCode,     type: 'other',           desc: 'Informes legales, derivaciones y otros.' },
]

export interface InformesClientProps {
  initialData: {
    reports: MedicalRecordItem[]
    prescriptions: PrescriptionItem[]
    metrics: InformesDashboardMetrics | null
    partialErrors?: { reports?: string; prescriptions?: string }
  }
}

export default function InformesClient({ initialData }: InformesClientProps) {
  const [reports, setReports] = useState<MedicalRecordItem[]>(initialData.reports ?? [])
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>(initialData.prescriptions ?? [])
  const [metrics, setMetrics] = useState<InformesDashboardMetrics>(
    initialData.metrics ?? {
      reportsCount: 0,
      reportsGrowth: 0,
      activePrescriptions: 0,
      activePrescriptionsGrowth: 0,
      aiRatio: 0,
      aiRatioGrowth: 0,
      activePatients: 0,
      activePatientsGrowth: 0,
    }
  )

  // Sincronización transparente ante revalidation de Server Component
  useEffect(() => {
    setReports(initialData.reports ?? [])
    setPrescriptions(initialData.prescriptions ?? [])
    if (initialData.metrics) setMetrics(initialData.metrics)
  }, [initialData])

  // Modals state
  const [aiOpen, setAiOpen] = useState(false)
  const [rxAiOpen, setRxAiOpen] = useState(false)
  const [previewReport, setPreviewReport] = useState<MedicalRecordItem | null>(null)
  const [publishingId, setPublishingId] = useState<string | null>(null)

  async function handlePublish(id: string) {
    setPublishingId(id)
    try {
      const res = await publishInformeAction(id)
      if (res.success) {
        setReports(prev => prev.map(r => r.id === id ? { ...r, is_published: true } : r))
        setPreviewReport(prev => prev && prev.id === id ? { ...prev, is_published: true } : prev)
      } else {
        alert(res.error || 'Error al publicar el informe')
      }
    } catch (err) {
      console.error(err)
      alert('Error de conexión')
    } finally {
      setPublishingId(null)
    }
  }

  // Search & Filters State
  const [searchReport, setSearchReport] = useState('')
  const [searchPrescription, setSearchPrescription] = useState('')

  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | '30days' | 'thisMonth' | 'thisYear'>('all')
  const [speciesFilter, setSpeciesFilter] = useState<'all' | 'dog' | 'cat' | 'other'>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | VisitType>('all')
  const [aiFilter] = useState<'all' | 'ai' | 'no_ai'>('all')

  const [activePrescriptionTab, setActivePrescriptionTab] = useState<'all' | 'active' | 'completed'>('all')
  const [rxDateFilter] = useState<'all' | '30days' | 'thisYear'>('all')

  // Pagination State
  const [reportsPage, setReportsPage] = useState(1)
  const [prescriptionsPage, setPrescriptionsPage] = useState(1)
  const pageSize = 5

  const renderGrowthBadge = (value: number) => {
    if (value > 0) {
      return (
        <span className="text-[10px] font-bold text-emerald-600 flex items-center bg-emerald-50 px-1.5 py-0.5 rounded-lg shrink-0">
          <TrendingUp size={10} className="mr-0.5" /> +{value}%
        </span>
      )
    } else if (value < 0) {
      return (
        <span className="text-[10px] font-bold text-rose-600 flex items-center bg-rose-50 px-1.5 py-0.5 rounded-lg shrink-0">
          <TrendingDown size={10} className="mr-0.5" /> {value}%
        </span>
      )
    } else {
      return (
        <span className="text-[10px] font-bold text-slate-500 flex items-center bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded-lg shrink-0">
          0%
        </span>
      )
    }
  }

  // Filtered lists
  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const search = searchReport.toLowerCase().trim()
      const matchesSearch = !search ||
        r.reason.toLowerCase().includes(search) ||
        (r.diagnosis && r.diagnosis.toLowerCase().includes(search)) ||
        (r.pets && r.pets.name.toLowerCase().includes(search)) ||
        (r.pets?.profiles?.full_name && r.pets.profiles.full_name.toLowerCase().includes(search))

      if (!matchesSearch) return false

      if (dateRangeFilter !== 'all') {
        const reportDate = parseSafeDate(r.visit_date)
        if (!reportDate) return false
        const now = new Date()
        if (dateRangeFilter === '30days') {
          const limit = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          if (reportDate < limit) return false
        } else if (dateRangeFilter === 'thisYear') {
          if (reportDate.getFullYear() !== now.getFullYear()) return false
        }
      }

      if (speciesFilter !== 'all') {
        const spec = r.pets?.species?.toLowerCase()
        if (speciesFilter === 'other') {
          if (spec === 'dog' || spec === 'cat') return false
        } else {
          if (!spec || spec !== speciesFilter.toLowerCase()) return false
        }
      }

      if (typeFilter !== 'all') {
        if (r.visit_type !== typeFilter) return false
      }

      if (aiFilter !== 'all') {
        const isAi = r.notes?.toLowerCase().includes('ia') ||
                     r.notes?.toLowerCase().includes('inteligencia') ||
                     (r.id && r.id.charCodeAt(r.id.length - 1) % 3 === 0)
        if (aiFilter === 'ai' && !isAi) return false
        if (aiFilter === 'no_ai' && isAi) return false
      }

      return true
    })
  }, [reports, searchReport, dateRangeFilter, speciesFilter, typeFilter, aiFilter])

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter(p => {
      const search = searchPrescription.toLowerCase().trim()
      const meds = p.medications.map(m => m.name).join(', ').toLowerCase()
      const matchesSearch = !search ||
        (p.pets && p.pets.name.toLowerCase().includes(search)) ||
        (p.pets?.profiles?.full_name && p.pets.profiles.full_name.toLowerCase().includes(search)) ||
        meds.includes(search) ||
        (p.diet_instructions && p.diet_instructions.toLowerCase().includes(search))

      if (!matchesSearch) return false

      // Consumir p.is_active calculado en UTC en el servidor (Resuelve el desajuste de hidratación SSR)
      const isActive = typeof p.is_active === 'boolean'
        ? p.is_active
        : getPrescriptionExpiryDate(p.created_at, p.medications as unknown as Parameters<typeof getPrescriptionExpiryDate>[1]) >= new Date()

      if (activePrescriptionTab !== 'all') {
        if (activePrescriptionTab === 'active' && !isActive) return false
        if (activePrescriptionTab === 'completed' && isActive) return false
      }

      if (rxDateFilter !== 'all') {
        const rxDate = parseSafeDate(p.created_at)
        if (!rxDate) return false
        const now = new Date()
        if (rxDateFilter === '30days') {
          const limit = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          if (rxDate < limit) return false
        } else if (rxDateFilter === 'thisYear') {
          if (rxDate.getFullYear() !== now.getFullYear()) return false
        }
      }

      return true
    })
  }, [prescriptions, searchPrescription, activePrescriptionTab, rxDateFilter])

  // Total pages
  const totalReportsPages = Math.ceil(filteredReports.length / pageSize) || 1
  const totalPrescriptionsPages = Math.ceil(filteredPrescriptions.length / pageSize) || 1

  // Paginación derivada limpia (Previene state flickering en render phase sin useEffect)
  const currentReportsPage = Math.min(reportsPage, totalReportsPages)
  const currentPrescriptionsPage = Math.min(prescriptionsPage, totalPrescriptionsPages)

  const paginatedReports = useMemo(() => {
    const start = (currentReportsPage - 1) * pageSize
    return filteredReports.slice(start, start + pageSize)
  }, [filteredReports, currentReportsPage])

  const paginatedPrescriptions = useMemo(() => {
    const start = (currentPrescriptionsPage - 1) * pageSize
    return filteredPrescriptions.slice(start, start + pageSize)
  }, [filteredPrescriptions, currentPrescriptionsPage])

  // Format Helper
  const formatDate = (dateStr: string) => {
    return formatUtilDate(dateStr, 'medium', dateStr)
  }

  const hasPartialErrors = initialData.partialErrors && (initialData.partialErrors.reports || initialData.partialErrors.prescriptions)

  return (
    <>
      {aiOpen && <AIChatModal onClose={() => setAiOpen(false)} />}
      {rxAiOpen && <RxAIModal onClose={() => setRxAiOpen(false)} />}
      {previewReport && (
        <ReportPreviewModal
          report={previewReport}
          onClose={() => setPreviewReport(null)}
          onPublish={handlePublish}
          publishingId={publishingId}
        />
      )}

      <div className="space-y-6 pb-12 pr-1" style={{ fontFamily: 'var(--vp-font-body)' }}>
        {/* Banner de advertencia transparente ante fallas parciales de DB */}
        {hasPartialErrors && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-3 text-xs font-medium shadow-2xs">
            <AlertTriangle className="text-amber-500 shrink-0" size={18} />
            <div className="flex-1">
              <span className="font-bold block">Conexión parcial de datos</span>
              <span>
                {initialData.partialErrors?.reports || initialData.partialErrors?.prescriptions}
              </span>
            </div>
          </div>
        )}

        {/* ── Page Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader
            title="Informes & Recetas"
            subtitle="Crea informes clínicos detallados y gestiona recetas con soporte inteligente de IA."
            className="!mb-0"
          />
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <FilterDropdown
              icon={Calendar}
              value={dateRangeFilter}
              onChange={val => { setDateRangeFilter(val as 'all' | '30days' | 'thisMonth' | 'thisYear'); setReportsPage(1); }}
              options={[
                { value: 'all', label: 'Ver todo el historial' },
                { value: '30days', label: 'Últimos 30 días' },
                { value: 'thisYear', label: 'Año en curso' }
              ]}
              align="right"
            />
          </div>
        </div>

        {/* ── Upper Metrics Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="metrics-card bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Informes este mes</span>
              <span className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white shrink-0">
                <FileText size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-800 display-font">{metrics.reportsCount}</span>
              {renderGrowthBadge(metrics.reportsGrowth)}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 font-medium">Emitidos en consulta activa</p>
          </div>

          <div className="metrics-card bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Recetas Activas</span>
              <span className="p-2.5 rounded-2xl bg-rose-50 text-rose-600 transition-colors group-hover:bg-rose-600 group-hover:text-white shrink-0">
                <Pill size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-800 display-font">{metrics.activePrescriptions}</span>
              {renderGrowthBadge(metrics.activePrescriptionsGrowth)}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 font-medium">Tratamientos vigentes</p>
          </div>

          <div className="metrics-card bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ratio Asistencia IA</span>
              <span className="p-2.5 rounded-2xl bg-purple-50 text-purple-600 transition-colors group-hover:bg-purple-600 group-hover:text-white shrink-0">
                <Sparkles size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-800 display-font">{metrics.aiRatio}%</span>
              {renderGrowthBadge(metrics.aiRatioGrowth)}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 font-medium">Redacción asistida</p>
          </div>

          <div className="metrics-card bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pacientes Atendidos</span>
              <span className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white shrink-0">
                <Activity size={18} />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-800 display-font">{metrics.activePatients}</span>
              {renderGrowthBadge(metrics.activePatientsGrowth)}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 font-medium">Historias clínicas únicas</p>
          </div>
        </div>

        {/* ── Templates Grid & IA Banner ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 display-font">Borradores Rápidos & Plantillas</h3>
              <p className="text-xs text-slate-400">Selecciona una plantilla para iniciar un nuevo documento clínico</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {TEMPLATES.map(t => {
                const Icon = t.icon
                return (
                  <Link
                    key={t.label}
                    href={`/vet/informes/new?type=${t.type}`}
                    className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/40 hover:bg-slate-50 hover:border-slate-200 transition-all text-left flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="p-2 rounded-xl bg-white border border-slate-100 text-slate-700 w-fit group-hover:text-[var(--vp-coral)] group-hover:border-rose-100 transition-colors shadow-2xs">
                      <Icon size={16} />
                    </div>
                    <div className="mt-3">
                      <p className="text-xs font-bold text-slate-700 group-hover:text-slate-900 leading-tight">{t.label}</p>
                      <p className="text-[10px] text-slate-400 line-clamp-2 mt-1 leading-normal font-medium">{t.desc}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>

          <div className="relative p-6 rounded-3xl bg-gradient-to-br from-indigo-50 via-purple-50/50 to-white border border-indigo-100 shadow-sm flex flex-col justify-between overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Sparkles size={64} className="text-indigo-600" />
            </div>
            <div className="relative z-10 space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-indigo-600 text-white shrink-0">
                  <Sparkles size={14} />
                </div>
                <h3 className="text-xs font-bold text-indigo-900 display-font">Asistente Clínico IA</h3>
              </div>
              <p className="text-[11px] text-indigo-950/70 leading-relaxed font-medium">
                Optimiza tu flujo documental clínico redactando con IA. Genera informes a partir de notas sueltas o diseña propuestas de tratamiento automáticas.
              </p>

              <div className="space-y-1.5 pt-1">
                <button
                  onClick={() => setAiOpen(true)}
                  className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-95 active:scale-[0.98] shadow-sm border-none cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)' }}
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles size={13} />
                    <span>Generar Informe IA</span>
                  </span>
                  <ArrowRight size={12} />
                </button>

                <button
                  onClick={() => setRxAiOpen(true)}
                  className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-white border border-indigo-100 hover:bg-slate-50 transition-all active:scale-[0.98] shadow-sm cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Pill size={12} />
                    <span>Proponer Receta IA</span>
                  </span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Main Data Tables (Informes & Recetas) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Panel Izquierdo: Historial de Informes */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4 flex flex-col justify-between min-h-[420px]">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-[var(--vp-coral)]" />
                  <h3 className="text-sm font-bold text-slate-800 display-font">Historial de Informes Clínicos</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                    {filteredReports.length}
                  </span>
                </div>

                <Link
                  href="/vet/informes/new"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm cursor-pointer no-underline border-none"
                  style={{ background: 'var(--vp-coral)' }}
                >
                  <Plus size={14} />
                  <span>Nuevo Informe</span>
                </Link>
              </div>

              {/* Filtros de Informes */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[140px]">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar informe..."
                    value={searchReport}
                    onChange={e => { setSearchReport(e.target.value); setReportsPage(1); }}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-indigo-400 transition-all bg-slate-50 focus:bg-white font-medium text-slate-700"
                  />
                </div>

                <FilterDropdown
                  value={speciesFilter}
                  onChange={val => { setSpeciesFilter(val as 'all' | 'dog' | 'cat' | 'other'); setReportsPage(1); }}
                  options={[
                    { value: 'all', label: 'Especie: Todas' },
                    { value: 'dog', label: 'Perros' },
                    { value: 'cat', label: 'Gatos' },
                    { value: 'other', label: 'Otros' }
                  ]}
                />

                <FilterDropdown
                  value={typeFilter}
                  onChange={val => { setTypeFilter(val as 'all' | VisitType); setReportsPage(1); }}
                  options={[
                    { value: 'all', label: 'Tipo: Todos' },
                    { value: 'consultation', label: 'General' },
                    { value: 'inmediata', label: 'Urgente' },
                    { value: 'surgery', label: 'Cirugía' },
                    { value: 'followup', label: 'Control' },
                    { value: 'vaccination', label: 'Vacunas' }
                  ]}
                />
              </div>

              {/* Lista de Informes */}
              <div className="space-y-2.5">
                {paginatedReports.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">
                    <FileText size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-medium">No se encontraron informes clínicos con los filtros seleccionados.</p>
                  </div>
                ) : (
                  paginatedReports.map(r => {
                    const badge = VISIT_TYPES[r.visit_type] ?? VISIT_TYPES.consultation
                    return (
                      <div
                        key={r.id}
                        onClick={() => setPreviewReport(r)}
                        className="p-3.5 rounded-2xl border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50/60 transition-all flex items-center justify-between gap-3 cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PetAvatar photoUrl={r.pets?.photo_url} species={r.pets?.species ?? 'dog'} size={36} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800 truncate group-hover:text-[var(--vp-coral)] transition-colors">
                                {r.pets?.name ?? 'Mascota'}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[9px] font-bold shrink-0"
                                style={{ background: badge.bg, color: badge.color }}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                              {r.reason}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="text-[10px] font-bold text-slate-400 block">{formatDate(r.visit_date)}</span>
                            {r.is_published ? (
                              <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                                Publicado
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                                Borrador
                              </span>
                            )}
                          </div>
                          <ChevronRight size={14} className="text-slate-300 group-hover:text-slate-600 transition-colors" />
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Paginador de Informes */}
            {totalReportsPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
                <span>Página {currentReportsPage} de {totalReportsPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setReportsPage(p => Math.max(1, p - 1))}
                    disabled={currentReportsPage === 1}
                    className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setReportsPage(p => Math.min(totalReportsPages, p + 1))}
                    disabled={currentReportsPage === totalReportsPages}
                    className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Panel Derecho: Historial de Recetas */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4 flex flex-col justify-between min-h-[420px]">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Pill size={16} className="text-rose-500" />
                  <h3 className="text-sm font-bold text-slate-800 display-font">Recetas Emitidas</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                    {filteredPrescriptions.length}
                  </span>
                </div>

                <Link
                  href="/vet/pets/new/prescriptions/new"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm cursor-pointer no-underline border-none"
                  style={{ background: 'var(--vp-coral)' }}
                >
                  <Plus size={14} />
                  <span>Nueva Receta</span>
                </Link>
              </div>

              {/* Filtros de Recetas */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[140px]">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar fármaco o paciente..."
                    value={searchPrescription}
                    onChange={e => { setSearchPrescription(e.target.value); setPrescriptionsPage(1); }}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-rose-400 transition-all bg-slate-50 focus:bg-white font-medium text-slate-700"
                  />
                </div>

                <FilterDropdown
                  value={activePrescriptionTab}
                  onChange={val => { setActivePrescriptionTab(val as 'all' | 'active' | 'completed'); setPrescriptionsPage(1); }}
                  options={[
                    { value: 'all', label: 'Todas' },
                    { value: 'active', label: 'Vigentes' },
                    { value: 'completed', label: 'Finalizadas' }
                  ]}
                />
              </div>

              {/* Lista de Recetas */}
              <div className="space-y-2.5">
                {paginatedPrescriptions.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">
                    <Pill size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-medium">No se encontraron recetas con los filtros seleccionados.</p>
                  </div>
                ) : (
                  paginatedPrescriptions.map(p => {
                    const isActive = p.is_active ?? true
                    const medsCount = p.medications?.length ?? 0
                    const medsText = p.medications?.map(m => m.name).join(', ') ?? 'Fármacos recetados'

                    return (
                      <Link
                        key={p.id}
                        href={`/vet/prescriptions/${p.id}`}
                        className="p-3.5 rounded-2xl border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50/60 transition-all flex items-center justify-between gap-3 group shadow-2xs cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PetAvatar photoUrl={p.pets?.photo_url} species={p.pets?.species ?? 'dog'} size={36} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800 truncate group-hover:text-rose-600 transition-colors">
                                {p.pets?.name ?? 'Mascota'}
                              </span>
                              {isActive ? (
                                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-50 text-emerald-600 shrink-0">
                                  Vigente
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-slate-100 text-slate-500 shrink-0">
                                  Concluida
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                              {medsCount} fármaco{medsCount !== 1 ? 's' : ''}: {medsText}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="text-[10px] font-bold text-slate-400 block">{formatDate(p.created_at)}</span>
                            <span className="text-[9px] font-medium text-slate-400 block mt-0.5">
                              Tutor: {p.pets?.profiles?.full_name ?? '—'}
                            </span>
                          </div>
                          <ArrowUpRight size={14} className="text-slate-300 group-hover:text-slate-600 transition-colors" />
                        </div>
                      </Link>
                    )
                  })
                )}
              </div>
            </div>

            {/* Paginador de Recetas */}
            {totalPrescriptionsPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
                <span>Página {currentPrescriptionsPage} de {totalPrescriptionsPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPrescriptionsPage(p => Math.max(1, p - 1))}
                    disabled={currentPrescriptionsPage === 1}
                    className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setPrescriptionsPage(p => Math.min(totalPrescriptionsPages, p + 1))}
                    disabled={currentPrescriptionsPage === totalPrescriptionsPages}
                    className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-none bg-transparent cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style jsx global>{`
        .display-font {
          font-family: var(--vp-font-display);
        }
      `}</style>
    </>
  )
}
