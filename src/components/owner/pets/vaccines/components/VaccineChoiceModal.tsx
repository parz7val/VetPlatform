import { ShieldCheck, X } from 'lucide-react'

interface VaccineChoiceModalProps {
  isOpen: boolean
  vaccineName: string
  onClose: () => void
  onBookAppointment: () => void
  onRegisterDirectly: () => void
}

export default function VaccineChoiceModal({
  isOpen,
  vaccineName,
  onClose,
  onBookAppointment,
  onRegisterDirectly,
}: VaccineChoiceModalProps) {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl border border-slate-200/75 shadow-2xl flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 display-font leading-none flex items-center gap-2">
            <ShieldCheck size={16} className="text-[var(--vp-coral)]" />
            <span>Aplicar vacuna</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors border-none bg-transparent cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              ¿Deseas solicitar una cita veterinaria para aplicar la vacuna{' '}
              <strong>{vaccineName}</strong> o solo deseas registrar los datos de una dosis ya
              aplicada?
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={onBookAppointment}
              className="px-4 py-2.5 text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] rounded-xl cursor-pointer border-none flex items-center justify-center gap-1.5"
              style={{ background: 'var(--vp-coral)' }}
            >
              Solicitar una cita
            </button>
            <button
              type="button"
              onClick={onRegisterDirectly}
              className="px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors border-none cursor-pointer flex items-center justify-center gap-1.5"
            >
              Solo registrar datos
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
