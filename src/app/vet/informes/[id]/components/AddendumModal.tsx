'use client'

import React, { useState } from 'react'
import { X, FilePlus, Loader2, AlertCircle, ShieldCheck } from 'lucide-react'

interface AddendumModalProps {
  reportId: string
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function AddendumModal({
  reportId,
  isOpen,
  onClose,
  onSuccess,
}: AddendumModalProps) {
  const [body, setBody] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = body.trim()
    if (!trimmed) {
      setError('El contenido de la adenda no puede estar vacío.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/vet/informes/${reportId}/addenda`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar la adenda clínica.')
      }

      setBody('')
      onSuccess()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error inesperado al guardar la adenda.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* CABECERA */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-50 text-teal-700">
              <FilePlus size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Agregar Adenda Clínica</h3>
              <p className="text-xs text-slate-500">Nota o corrección inmutable anexa al informe</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
          >
            <X size={18} />
          </button>
        </div>

        {/* ALERTA INMUTABILIDAD */}
        <div className="mx-5 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-800">
          <ShieldCheck size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Aviso Clínico-Legal:</strong> Las adendas registradas se firman con tu perfil profesional y quedan asociadas al historial de forma <u>inmutable</u> (no se pueden editar ni borrar una vez guardadas).
          </p>
        </div>

        {/* FORMULARIO */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Contenido de la Adenda / Observación Posterior *
            </label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escribe aquí los hallazgos complementarios, correcciones aclaratorias o notas de seguimiento..."
              className="w-full p-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all placeholder:text-slate-400"
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          {/* BOTONES */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border-none cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !body.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white rounded-lg transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 border-none cursor-pointer shadow-sm"
              style={{ background: 'var(--vp-coral)' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <FilePlus size={14} />
                  <span>Guardar Adenda</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
