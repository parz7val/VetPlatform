'use client'

import { Bot, ShieldCheck, Lock, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import {
  PROVIDER_LABEL,
  PROVIDER_MODELS,
  type AgentFormState,
  type Provider,
} from './agentConfigConstants'

interface AgentModelSectionProps {
  form: AgentFormState
  provider: Provider
  envProvider?: Provider | null
  testing: boolean
  saving: boolean
  testResult: string
  onSetField: <K extends keyof AgentFormState>(key: K, val: AgentFormState[K]) => void
  onSelectProvider: (p: Provider) => void
  onTestAgent: () => void
}

const inp = 'w-full px-3 py-2.5 text-sm border rounded-xl outline-none transition'
const inpS = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }

export function AgentModelSection({
  form,
  provider,
  envProvider,
  testing,
  saving,
  testResult,
  onSetField,
  onSelectProvider,
  onTestAgent,
}: AgentModelSectionProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
        <h3 className="font-semibold text-sm mb-4 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
          <Bot size={18} className="text-slate-500" />
          Identidad del Agente
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>Nombre</label>
            <input
              value={form.name}
              onChange={e => onSetField('name', e.target.value)}
              className={inp}
              style={inpS}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--vp-coral)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--vp-border)' }}
              placeholder="Dr. VetPlatform"
            />
          </div>
          <div className="flex items-end gap-3">
            <label className="flex items-center gap-2 cursor-pointer mb-2">
              <div
                onClick={() => onSetField('is_active', !form.is_active)}
                className="relative w-11 h-6 rounded-full transition cursor-pointer"
                style={{ background: form.is_active ? 'var(--vp-coral)' : '#d1d5db' }}
              >
                <div
                  className="absolute top-0.5 transition-all rounded-full bg-white w-5 h-5"
                  style={{ left: form.is_active ? '22px' : '2px' }}
                />
              </div>
              <span className="text-sm font-medium" style={{ color: 'var(--vp-ink)' }}>
                {form.is_active ? 'Agente activo' : 'Agente inactivo'}
              </span>
            </label>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600" />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)', margin: 0 }}>
              Credenciales & Modelo LLM
            </h3>
          </div>

          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/60 flex items-center gap-1.5">
            <Lock size={12} /> Gestionado en Servidor Seguro (.env)
          </span>
        </div>

        <div className="space-y-4">
          {envProvider && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center justify-between text-xs text-emerald-900 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
                <span>
                  Clave de API detectada desde <strong>GitHub Secrets / Servidor</strong>:{' '}
                  <span className="font-bold underline">{PROVIDER_LABEL[envProvider]}</span>
                </span>
              </div>
              <span className="text-[10px] font-bold bg-emerald-200/60 text-emerald-900 px-2.5 py-0.5 rounded-full">
                Activa en Backend
              </span>
            </div>
          )}

          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">Proveedor Seleccionado:</span>
                <span className="text-xs font-extrabold text-vp-coral">
                  {PROVIDER_LABEL[provider] || 'MiniMax (Internacional)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Puedes alternar entre proveedores y seleccionar el modelo deseado sin ingresar credenciales sensibles en el navegador.
              </p>
            </div>

            <button
              type="button"
              onClick={onTestAgent}
              disabled={testing || saving}
              className="btn-vp px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-1.5 border-none"
            >
              {testing ? <Loader2 size={13} className="animate-spin" /> : null}
              <span>{testing ? 'Probando...' : 'Verificar Conexión'}</span>
            </button>
          </div>

          {testResult && (
            <div
              className={`text-xs px-3 py-2.5 rounded-xl border flex items-center gap-2 ${
                testResult.startsWith('Conexión exitosa')
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60'
                  : 'bg-rose-50 text-rose-800 border-rose-200/60'
              }`}
            >
              {testResult.startsWith('Conexión exitosa') ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
              <span>{testResult}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-2 text-slate-500">Elegir Proveedor de IA</label>
            <div className="flex items-center gap-2 flex-wrap">
              {(['minimax', 'gemini', 'openai', 'openrouter'] as Provider[]).map((p) => {
                const isSelected = provider === p
                const isEnvActive = envProvider === p
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSelectProvider(p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{PROVIDER_LABEL[p]}</span>
                    {isEnvActive && (
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                          isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Env
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--vp-muted)' }}>
              Modelo Activo ({PROVIDER_LABEL[provider] || provider})
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(PROVIDER_MODELS[provider] || PROVIDER_MODELS.minimax).map(m => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onSetField('model', m.value)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    form.model === m.value
                      ? 'border-rose-300 bg-rose-50/60 text-rose-700 shadow-2xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <p className="text-xs font-bold">{m.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>
              Temperatura: {form.temperature} <span style={{ fontWeight: 400 }}>(0 = preciso, 1 = creativo)</span>
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={form.temperature}
              onChange={e => onSetField('temperature', parseFloat(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </>
  )
}
