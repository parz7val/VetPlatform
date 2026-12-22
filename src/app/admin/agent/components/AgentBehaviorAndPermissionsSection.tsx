'use client'

import { Sliders, Zap, Database, X, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import {
  DB_MODULES_CONFIG,
  type AgentFormState,
  type DbPermissions,
} from './agentConfigConstants'

interface AgentBehaviorAndPermissionsSectionProps {
  form: AgentFormState
  newSkill: string
  togglingPermKey: string | null
  permSuccessMsg: string
  onNewSkillChange: (val: string) => void
  onAddSkill: () => void
  onRemoveSkill: (idx: number) => void
  onSystemPromptChange: (val: string) => void
  onToggleDbPermission: (permKey: keyof DbPermissions) => void
}

export function AgentBehaviorAndPermissionsSection({
  form,
  newSkill,
  togglingPermKey,
  permSuccessMsg,
  onNewSkillChange,
  onAddSkill,
  onRemoveSkill,
  onSystemPromptChange,
  onToggleDbPermission,
}: AgentBehaviorAndPermissionsSectionProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
        <h3 className="font-semibold text-sm mb-1 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
          <Sliders size={18} className="text-slate-500" />
          Prompt del Sistema
        </h3>
        <p className="text-xs mb-3 text-slate-400">Define la personalidad, tono y comportamiento del agente</p>
        <textarea
          value={form.system_prompt}
          onChange={e => onSystemPromptChange(e.target.value)}
          rows={6}
          placeholder="Vacío: se usa el prompt por defecto de la plataforma"
          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 transition-all resize-none text-slate-800 bg-white"
        />
      </div>

      <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
        <h3 className="font-semibold text-sm mb-1 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
          <Zap size={18} className="text-amber-500" />
          Habilidades del Agente
        </h3>
        <p className="text-xs mb-4 text-slate-400">Se incluyen en el contexto para guiar el comportamiento</p>
        <ul className="space-y-2 mb-3">
          {form.skills.map((skill, i) => (
            <li key={i} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
              <Zap size={14} className="text-amber-500 shrink-0" />
              <span className="flex-1 text-xs font-medium text-slate-800">{skill}</span>
              <button
                onClick={() => onRemoveSkill(i)}
                className="p-1 text-slate-400 hover:text-rose-600 transition-colors border-none bg-transparent cursor-pointer"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            value={newSkill}
            onChange={e => onNewSkillChange(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), onAddSkill())}
            placeholder="Nueva habilidad…"
            className="w-full px-3 py-2.5 text-sm border rounded-xl outline-none transition flex-1"
            style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--vp-coral)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--vp-border)' }}
          />
          <button onClick={onAddSkill} className="btn-vp px-4 text-xs font-semibold rounded-xl cursor-pointer">
            Agregar
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Database size={18} className="text-rose-600" />
              Permisos de Acceso a la Base de Datos
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Gestiona de forma asíncrona qué módulos de información puede consultar la IA.
            </p>
          </div>

          {permSuccessMsg && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/60 animate-in fade-in">
              {permSuccessMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {DB_MODULES_CONFIG.map(module => {
            const isEnabled = form.db_permissions[module.key] ?? true
            const isToggling = togglingPermKey === module.key
            const IconComponent = module.icon

            return (
              <div
                key={module.key}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  isEnabled ? 'bg-white border-slate-200/80 shadow-2xs' : 'bg-slate-50/50 border-slate-100 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isEnabled ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <IconComponent size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900">{module.label}</h4>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{module.desc}</p>
                    </div>
                  </div>

                  <div className="flex items-center shrink-0">
                    {isToggling ? (
                      <Loader2 size={16} className="animate-spin text-rose-600" />
                    ) : (
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => onToggleDbPermission(module.key)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600" />
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px]">
                  <span className="text-slate-400">Estado de permiso:</span>
                  {isEnabled ? (
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 size={10} /> Permitido
                    </span>
                  ) : (
                    <span className="font-bold text-slate-400 flex items-center gap-1">
                      <XCircle size={10} /> Restringido
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <p className="text-xs text-slate-400">
          El agente consulta el contexto filtrado por estos permisos antes de generar cada respuesta diagnóstica.
        </p>
      </div>
    </>
  )
}
