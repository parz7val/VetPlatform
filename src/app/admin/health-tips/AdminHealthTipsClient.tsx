'use client'

import React, { useState } from 'react'
import { Lightbulb, Sparkles, CheckCircle2, Archive, Loader2, Filter, Edit3, X } from 'lucide-react'

interface AdminHealthTipsClientProps {
  initialTips: any[]
}

export default function AdminHealthTipsClient({ initialTips }: AdminHealthTipsClientProps) {
  const [tips, setTips] = useState<any[]>(initialTips)
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [isGenerating, setIsGenerating] = useState(false)
  const [showGenModal, setShowGenModal] = useState(false)
  const [genCategory, setGenCategory] = useState('prevencion')
  const [genSpecies, setGenSpecies] = useState('all')
  const [genCount, setGenCount] = useState(3)
  const [errorMsg, setErrorMsg] = useState('')
  const [editingTip, setEditingTip] = useState<any | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleGenerate = async () => {
    setIsGenerating(true)
    setErrorMsg('')
    try {
      const res = await fetch('/api/admin/health-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          category: genCategory,
          targetSpecies: genSpecies,
          count: genCount,
        }),
      })
      const data = await res.json()
      if (data.success && data.tips) {
        setTips((prev) => [...data.tips, ...prev])
        setShowGenModal(false)
      } else {
        setErrorMsg(data.error || 'Error al generar tips con IA')
      }
    } catch (err: any) {
      setErrorMsg(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handlePublish = async (tipId: string) => {
    try {
      const res = await fetch('/api/admin/health-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'publish', tipId }),
      })
      const data = await res.json()
      if (data.success) {
        setTips((prev) =>
          prev.map((t) => (t.id === tipId ? { ...t, status: 'published', published_at: new Date().toISOString() } : t))
        )
      }
    } catch (err) {
      console.error('Publish error:', err)
    }
  }

  const handleArchive = async (tipId: string) => {
    try {
      const res = await fetch('/api/admin/health-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'archive', tipId }),
      })
      const data = await res.json()
      if (data.success) {
        setTips((prev) => prev.map((t) => (t.id === tipId ? { ...t, status: 'archived' } : t)))
      }
    } catch (err) {
      console.error('Archive error:', err)
    }
  }

  const handleUpdate = async () => {
    if (!editingTip) return
    setIsSaving(true)
    try {
      const res = await fetch('/api/admin/health-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          tipId: editingTip.id,
          title: editingTip.title,
          content: editingTip.content,
          category: editingTip.category,
          targetSpecies: editingTip.target_species,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setTips((prev) => prev.map((t) => (t.id === editingTip.id ? editingTip : t)))
        setEditingTip(null)
      }
    } catch (err) {
      console.error('Update error:', err)
    } finally {
      setIsSaving(false)
    }
  }

  const filtered = tips.filter((t) => {
    if (filterCategory !== 'all' && t.category !== filterCategory) return false
    if (filterStatus !== 'all' && t.status !== filterStatus) return false
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Lightbulb className="text-amber-500" size={22} />
            Gestión y Moderación de Tips de Salud
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generador editorial con IA, moderación clínica de consejos veterinarios y sincronización en vivo con la app móvil.
          </p>
        </div>
        <button
          onClick={() => setShowGenModal(true)}
          className="px-4 py-2 rounded-xl bg-coral-500 text-white hover:bg-coral-600 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
        >
          <Sparkles size={14} />
          Generar Tips con IA
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Total de Tips</span>
          <div className="text-2xl font-bold text-slate-900">{tips.length}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Publicados Activos</span>
          <div className="text-2xl font-bold text-emerald-600">
            {tips.filter((t) => t.status === 'published').length}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Borradores Pendientes</span>
          <div className="text-2xl font-bold text-amber-600">
            {tips.filter((t) => t.status === 'draft').length}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Generados por IA</span>
          <div className="text-2xl font-bold text-purple-600">
            {tips.filter((t) => t.is_ai_generated).length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200/80 text-xs">
        <span className="text-slate-400 font-medium flex items-center gap-1">
          <Filter size={13} /> Filtrar por:
        </span>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
        >
          <option value="all">Todas las categorías</option>
          <option value="higiene">Higiene</option>
          <option value="nutricion">Nutrición</option>
          <option value="salud">Salud General</option>
          <option value="prevencion">Prevención</option>
          <option value="alergias">Alergias</option>
          <option value="bienestar">Bienestar</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
        >
          <option value="all">Todos los estados</option>
          <option value="draft">Borrador</option>
          <option value="published">Publicado</option>
          <option value="archived">Archivado</option>
        </select>
      </div>

      {/* Grid of Tips */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
            No hay recomendaciones que coincidan con los filtros seleccionados.
          </div>
        ) : (
          filtered.map((tip) => (
            <div
              key={tip.id}
              className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600">
                    {tip.category}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      tip.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : tip.status === 'draft'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {tip.status === 'published' ? 'Publicado' : tip.status === 'draft' ? 'Borrador' : 'Archivado'}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900">{tip.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{tip.content}</p>

                <div className="flex flex-wrap gap-1 pt-1">
                  {(tip.tags || []).map((tag: string, i: number) => (
                    <span key={i} className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded-md">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  onClick={() => setEditingTip(tip)}
                  className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 size={13} /> Editar
                </button>

                <div className="flex items-center gap-2">
                  {tip.status === 'draft' && (
                    <button
                      onClick={() => handlePublish(tip.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 size={13} /> Aprobar
                    </button>
                  )}
                  {tip.status !== 'archived' && (
                    <button
                      onClick={() => handleArchive(tip.id)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
                      title="Archivar"
                    >
                      <Archive size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Generator Modal */}
      {showGenModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles size={16} className="text-coral-500" />
                Generador de Consejos con IA
              </h3>
              <button
                onClick={() => setShowGenModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded-lg">{errorMsg}</p>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Categoría</label>
                <select
                  value={genCategory}
                  onChange={(e) => setGenCategory(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
                >
                  <option value="prevencion">Prevención Médica</option>
                  <option value="nutricion">Nutrición y Peso</option>
                  <option value="higiene">Higiene y Cepillado</option>
                  <option value="salud">Salud General</option>
                  <option value="alergias">Alergias y Dermatología</option>
                  <option value="bienestar">Comportamiento y Bienestar</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Especie Destinataria</label>
                <select
                  value={genSpecies}
                  onChange={(e) => setGenSpecies(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
                >
                  <option value="all">Todas (Perros y Gatos)</option>
                  <option value="dog">Exclusivo Perros</option>
                  <option value="cat">Exclusivo Gatos</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Cantidad a generar</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={genCount}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setShowGenModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                Generar Borradores
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingTip && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Editar Consejo de Salud</h3>
              <button
                onClick={() => setEditingTip(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Título</label>
                <input
                  type="text"
                  value={editingTip.title}
                  onChange={(e) => setEditingTip({ ...editingTip, title: e.target.value })}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-white text-slate-800"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Contenido</label>
                <textarea
                  rows={4}
                  value={editingTip.content}
                  onChange={(e) => setEditingTip({ ...editingTip, content: e.target.value })}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-white text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Categoría</label>
                  <select
                    value={editingTip.category}
                    onChange={(e) => setEditingTip({ ...editingTip, category: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-white text-slate-800"
                  >
                    <option value="higiene">Higiene</option>
                    <option value="nutricion">Nutrición</option>
                    <option value="salud">Salud General</option>
                    <option value="prevencion">Prevención</option>
                    <option value="alergias">Alergias</option>
                    <option value="bienestar">Bienestar</option>
                  </select>
                </div>

                <div>
                  <label className="font-medium text-slate-700 block mb-1">Especie</label>
                  <select
                    value={editingTip.target_species}
                    onChange={(e) => setEditingTip({ ...editingTip, target_species: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-white text-slate-800"
                  >
                    <option value="all">Todas</option>
                    <option value="dog">Perro</option>
                    <option value="cat">Gato</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setEditingTip(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdate}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? <Loader2 size={13} className="animate-spin" /> : null}
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
