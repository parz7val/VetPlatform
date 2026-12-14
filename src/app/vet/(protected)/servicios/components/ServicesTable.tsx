import React, { useState } from 'react'
import {
  Stethoscope,
  AlertTriangle,
  MapPin,
  AlertCircle,
  Edit2,
  Trash2,
  LayoutList,
  LayoutGrid,
  Search,
  Calendar,
  Video,
  Monitor,
  Sparkles,
  Loader2
} from 'lucide-react'
import { parseDescriptionAndColor, type MedicalService, CLINICAL_CATEGORIES, type ClinicalCategory } from '@/services/vet/services.utils'
import { formatCurrency } from '@/lib/utils/currency'
import ServicesGrid, { type GridSize } from './ServicesGrid'
import { CLINICAL_CATEGORY_ICONS } from './ServiceForm'

interface ServicesTableProps {
  services: MedicalService[]
  togglingId: string | null
  onNewClick: () => void
  onEditClick: (service: MedicalService) => void
  onToggleActive: (service: MedicalService) => Promise<void>
  onDeleteService: (service: MedicalService) => Promise<void>
  onAutoCategorize?: () => Promise<void>
  isAutoCategorizing?: boolean
}

export type ViewMode = 'table' | 'grid'

function ClinicalCategoryBadge({ category }: { category?: string | null }) {
  if (!category || !CLINICAL_CATEGORIES[category as ClinicalCategory]) {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-200">
        <AlertTriangle size={10} className="shrink-0" />
        <span>Sin Categoría (Inactivo)</span>
      </span>
    )
  }
  const info = CLINICAL_CATEGORIES[category as ClinicalCategory]
  const CategoryIconComp = CLINICAL_CATEGORY_ICONS[category as ClinicalCategory]
  return (
    <span
      className="inline-flex items-center gap-1.5 font-semibold text-[10.5px] px-2.5 py-0.5 rounded-full border"
      style={{
        backgroundColor: info.bgColor,
        color: info.color,
        borderColor: info.borderColor
      }}
    >
      {CategoryIconComp}
      <span>{info.label}</span>
    </span>
  )
}

function ModalityBadge({ modality }: { modality: string }) {
  const cfg = {
    presencial:   { label: 'Presencial',   bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', Icon: Calendar },
    videollamada: { label: 'Videollamada', bg: 'bg-indigo-50/80', text: 'text-indigo-700', border: 'border-indigo-200/60', Icon: Video },
    ambas:        { label: 'Presencial + Video', bg: 'bg-emerald-50/80', text: 'text-emerald-800', border: 'border-emerald-200/60', Icon: Monitor },
  }[modality] ?? { label: modality, bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', Icon: Calendar }

  const IconComp = cfg.Icon

  return (
    <span className={`inline-flex items-center gap-1 font-medium text-[11px] px-2.5 py-0.5 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <IconComp size={11} className="shrink-0" />
      <span>{cfg.label}</span>
    </span>
  )
}

function CancellationBadge({ policy }: { policy?: string }) {
  if (!policy) return null
  const labels: Record<string, { label: string; text: string; bg: string; border: string }> = {
    '2h':    { label: '2h mín.', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    '8h':    { label: '8h mín.', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    '24h':   { label: '24h mín.', text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    'never': { label: 'Sin cancel.', text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200/60' },
  }
  const cfg = labels[policy] ?? { label: policy, text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' }
  return (
    <span className={`inline-flex items-center gap-1 font-medium text-[10.5px] px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <AlertCircle size={10} className="shrink-0" />
      <span>{cfg.label}</span>
    </span>
  )
}

export default function ServicesTable({
  services,
  togglingId,
  onNewClick,
  onEditClick,
  onToggleActive,
  onDeleteService,
  onAutoCategorize,
  isAutoCategorizing = false,
}: ServicesTableProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [gridSize, setGridSize] = useState<GridSize>('md')
  const [searchTerm, setSearchTerm] = useState('')

  // Persistent view state in localStorage
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedView = localStorage.getItem('pf_services_view_mode') as ViewMode | null
      if (savedView === 'table' || savedView === 'grid') setViewMode(savedView)
      const savedSize = localStorage.getItem('pf_services_grid_size') as GridSize | null
      if (savedSize === 'sm' || savedSize === 'md' || savedSize === 'lg') setGridSize(savedSize)
    }
  }, [])

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode)
    if (typeof window !== 'undefined') {
      localStorage.setItem('pf_services_view_mode', mode)
    }
  }

  const handleGridSizeChange = (size: GridSize) => {
    setGridSize(size)
    if (typeof window !== 'undefined') {
      localStorage.setItem('pf_services_grid_size', size)
    }
  }

  const disabledWithoutCategory = services.filter(s => !s.clinical_category)

  // Filter services by search term
  const filteredServices = services.filter(s => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return s.name.toLowerCase().includes(term) || (s.modality && s.modality.toLowerCase().includes(term))
  })

  return (
    <div className="space-y-4">
      {/* Banner de Acción Requerida */}
      {disabledWithoutCategory.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 flex-wrap text-amber-900 text-xs font-semibold shadow-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[240px]">
            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
            <div>
              <p className="font-bold text-amber-900 m-0">Acción Requerida: Categorización Clínica</p>
              <p className="text-[11.5px] text-amber-700 font-medium mt-0.5 m-0">
                Tienes {disabledWithoutCategory.length} servicio(s) inhabilitado(s) por falta de Categoría Clínica. Puedes editarlos individualmente o categorizarlos de forma inteligente.
              </p>
            </div>
          </div>

          {onAutoCategorize && (
            <button
              type="button"
              onClick={onAutoCategorize}
              disabled={isAutoCategorizing}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-xs cursor-pointer disabled:opacity-50 shrink-0 border-none"
            >
              {isAutoCategorizing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Categorizando...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Categorizar Inteligente</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Toolbar — Filter & View Switches */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre o modalidad..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all placeholder:text-slate-400"
          />
        </div>

        {/* View Switches */}
        <div className="flex items-center gap-2">
          {/* Grid Size selector */}
          {viewMode === 'grid' && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleGridSizeChange('sm')}
                className={`px-2.5 py-1 rounded-lg transition-all border-none cursor-pointer text-[11px] ${
                  gridSize === 'sm' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Vista compacta (4 columnas)"
              >
                Compacta
              </button>
              <button
                type="button"
                onClick={() => handleGridSizeChange('md')}
                className={`px-2.5 py-1 rounded-lg transition-all border-none cursor-pointer text-[11px] ${
                  gridSize === 'md' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Vista mediana (3 columnas)"
              >
                Mediana
              </button>
              <button
                type="button"
                onClick={() => handleGridSizeChange('lg')}
                className={`px-2.5 py-1 rounded-lg transition-all border-none cursor-pointer text-[11px] ${
                  gridSize === 'lg' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Vista amplia (2 columnas)"
              >
                Amplia
              </button>
            </div>
          )}

          {/* Table vs Grid Switch */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              className={`p-1.5 rounded-lg transition-all border-none cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Vista de Tabla"
            >
              <LayoutList size={15} />
              <span className="hidden sm:inline">Tabla</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              className={`p-1.5 rounded-lg transition-all border-none cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Vista de Cuadrícula"
            >
              <LayoutGrid size={15} />
              <span className="hidden sm:inline">Cuadrícula</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {filteredServices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-xl mx-auto shadow-xs">
          <div className="w-12 h-12 rounded-2xl mx-auto mb-3 bg-slate-100 text-slate-700 flex items-center justify-center">
            <Stethoscope size={22} strokeWidth={1.8} />
          </div>
          <h3 className="font-bold text-slate-900 text-base">
            {services.length === 0 ? 'No hay servicios en tu catálogo' : 'No se encontraron servicios'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            {services.length === 0
              ? 'Comienza agregando los tipos de consultas, cirugías o controles que realizas.'
              : `No se encontraron coincidencias para "${searchTerm}". Intenta con otros términos.`}
          </p>
          {services.length === 0 && (
            <button onClick={onNewClick} className="bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs hover:scale-[1.01] transition-all cursor-pointer border-none">
              Agregar primer servicio
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <ServicesGrid
          services={filteredServices}
          gridSize={gridSize}
          togglingId={togglingId}
          onEditClick={onEditClick}
          onToggleActive={onToggleActive}
          onDeleteService={onDeleteService}
        />
      ) : (
        /* Sleek, Compact Table View */
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 text-slate-500 bg-slate-50/70">
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Servicio</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Categoría</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Modalidad</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Duración</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Precio</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Cancelación</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider">Activo</th>
                  <th className="px-4 py-2.5 font-semibold text-[11px] uppercase tracking-wider text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredServices.map(service => {
                  const { color } = parseDescriptionAndColor(service.description)
                  return (
                    <tr
                      key={service.id}
                      className={`hover:bg-slate-50/60 transition-colors ${!service.is_active ? 'opacity-60 bg-slate-50/30' : ''}`}
                    >
                      {/* Servicio Name & Indicator */}
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: color || '#64748b' }}
                            title="Color en agenda"
                          />
                          <div className="flex flex-col justify-center">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-slate-800 text-xs leading-tight">{service.name}</p>
                              {service.is_emergency && (
                                <span className="text-[9.5px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5">
                                  <AlertTriangle size={9} /> 24/7
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap mt-0.5">
                              {service.is_home_service && (
                                <span className="flex items-center gap-0.5 text-[10px] text-emerald-700 font-medium">
                                  <MapPin size={9} /> A domicilio
                                </span>
                              )}
                              {!!service.rest_minutes && (
                                <span className="text-[10px] text-slate-500">
                                  ☕ {service.rest_minutes}m descanso
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Categoría Clínica */}
                      <td className="px-4 py-2.5">
                        <ClinicalCategoryBadge category={service.clinical_category} />
                      </td>

                      {/* Modalidad */}
                      <td className="px-4 py-2.5">
                        <ModalityBadge modality={service.modality ?? 'presencial'} />
                      </td>

                      {/* Duración */}
                      <td className="px-4 py-2.5 text-slate-600 text-xs font-medium">
                        {service.duration_minutes} min
                      </td>

                      {/* Precio */}
                      <td className="px-4 py-2.5 font-bold text-slate-900 text-xs">
                        {formatCurrency(service.price)}
                      </td>

                      {/* Cancelación */}
                      <td className="px-4 py-2.5">
                        <CancellationBadge policy={service.cancellation_policy} />
                      </td>

                      {/* Switch Activo */}
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={service.is_active}
                          disabled={togglingId === service.id}
                          onClick={() => onToggleActive(service)}
                          className="relative shrink-0 w-8 h-4.5 rounded-full transition-colors focus:outline-none cursor-pointer border-none flex items-center"
                          style={{ backgroundColor: service.is_active ? 'var(--vp-coral)' : '#cbd5e1' }}
                        >
                          <span
                            className="absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all shadow-xs"
                            style={{ left: service.is_active ? 15 : 2 }}
                          />
                        </button>
                      </td>

                      {/* Acciones */}
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onEditClick(service)}
                            className="p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                            title="Editar servicio"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => onDeleteService(service)}
                            className="p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                            title="Eliminar servicio"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
