import { ShieldCheck, X, AlertTriangle, Loader2, Check } from 'lucide-react'
import type { FormEvent } from 'react'

interface AddVaccineModalProps {
  isOpen: boolean
  selectedVaccine: string | null
  formName: string
  setFormName: (v: string) => void
  formAppliedDate: string
  setFormAppliedDate: (v: string) => void
  formNextDate: string
  setFormNextDate: (v: string) => void
  formLot: string
  setFormLot: (v: string) => void
  submitting: boolean
  error: string
  onClose: () => void
  onSubmit: (e: FormEvent) => void
}

export default function AddVaccineModal({
  isOpen,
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
  onClose,
  onSubmit,
}: AddVaccineModalProps) {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl border border-slate-200/75 shadow-2xl flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 display-font leading-none flex items-center gap-2">
            <ShieldCheck size={16} className="text-[var(--vp-coral)]" />
            {selectedVaccine ? `Registrar vacuna: ${selectedVaccine}` : 'Registrar nueva vacuna'}
          </h3>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            disabled={submitting}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors border-none bg-transparent cursor-pointer disabled:opacity-50"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600 flex items-center gap-2">
              <AlertTriangle size={13} />
              {error}
            </div>
          )}

          {!selectedVaccine && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Nombre de la Vacuna *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Rabia, Pentavalente..."
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-semibold"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Fecha de Aplicación *
            </label>
            <input
              type="date"
              required
              value={formAppliedDate}
              onChange={(e) => setFormAppliedDate(e.target.value)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Próxima Dosis (Opcional)
            </label>
            <input
              type="date"
              value={formNextDate}
              onChange={(e) => setFormNextDate(e.target.value)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Número de Lote (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ej. LOT-12345, Pfizer-01..."
              value={formLot}
              onChange={(e) => setFormLot(e.target.value)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-semibold"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 flex-1 text-xs font-bold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50 border-none cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 flex-[2] text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 rounded-xl cursor-pointer border-none flex items-center justify-center gap-1.5"
              style={{ background: 'var(--vp-coral)' }}
            >
              {submitting ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Check size={13} strokeWidth={2.5} />
                  <span>Guardar</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
