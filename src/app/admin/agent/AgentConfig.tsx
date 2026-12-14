'use client'

import { useState } from 'react'
import { 
  Sparkles, 
  Zap, 
  Database, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Send, 
  Bot, 
  Sliders,
  PawPrint,
  ClipboardList,
  Pill,
  Syringe,
  Paperclip,
  Stethoscope,
  X,
  Lock,
  ShieldCheck
} from 'lucide-react'

type Provider = 'openai' | 'openrouter' | 'gemini' | 'minimax' | 'unknown'

function detectProvider(key: string, model?: string, envProvider?: Provider | null): Provider {
  if (envProvider) return envProvider
  const m = (model || '').toLowerCase()
  if (key.startsWith('sk-or-') || m.includes('openrouter')) return 'openrouter'
  if (key.startsWith('AIza') || m.startsWith('gemini')) return 'gemini'
  if (m.includes('minimax') || m.includes('abab')) return 'minimax'
  // Directiva central VetPlatform: Aunque exista clave legacy de OpenAI, el panel refleja MiniMax
  return 'minimax'
}

const PROVIDER_LABEL: Record<Provider, string> = {
  minimax:     'MiniMax (Internacional)',
  gemini:      'Google Gemini',
  openai:      'OpenAI',
  openrouter:  'OpenRouter',
  unknown:     'Personalizado',
}

const PROVIDER_MODELS: Record<Provider, { value: string; label: string; desc: string }[]> = {
  minimax: [
    { value: 'MiniMax-M3.1-Flash', label: 'MiniMax M3.1 Flash', desc: 'Rápido, económico y de alto rendimiento (Recomendado)' },
    { value: 'MiniMax-Text-01',    label: 'MiniMax Text 01',    desc: 'Máximo razonamiento clínico veterinario y contexto 4M' },
    { value: 'abab6.5s-chat',      label: 'Abab 6.5s Chat',      desc: 'Optimizado para diálogo empático y triage conversacional' },
    { value: 'MiniMax-VL-01',      label: 'MiniMax VL 01',      desc: 'Multimodal con visión para OCR de recetas y analíticas' },
  ],
  openai: [
    { value: 'gpt-4o',        label: 'GPT-4o',        desc: 'Más potente, ideal para análisis complejos' },
    { value: 'gpt-4o-mini',   label: 'GPT-4o Mini',   desc: 'Más rápido y económico' },
    { value: 'gpt-4-turbo',   label: 'GPT-4 Turbo',   desc: 'Alto rendimiento' },
    { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo', desc: 'Económico para consultas simples' },
  ],
  openrouter: [
    { value: 'anthropic/claude-sonnet-4-5',           label: 'Claude Sonnet 4.5',   desc: 'Anthropic — máxima calidad' },
    { value: 'openai/gpt-4o',                         label: 'GPT-4o',              desc: 'OpenAI vía OpenRouter' },
    { value: 'google/gemma-4-26b-a4b-it:free',        label: 'Gemma 4 26B (gratis)', desc: 'Google — gratuito' },
    { value: 'meta-llama/llama-3.3-70b-instruct',     label: 'Llama 3.3 70B',       desc: 'Meta — open source' },
    { value: 'deepseek/deepseek-chat-v3-0324:free',   label: 'DeepSeek V3 (gratis)', desc: 'DeepSeek — gratuito' },
    { value: 'mistralai/mistral-small-3.2-24b-instruct:free', label: 'Mistral Small (gratis)', desc: 'Mistral — gratuito' },
  ],
  gemini: [
    { value: 'gemini-2.0-flash',   label: 'Gemini 2.0 Flash',   desc: 'Más rápido y económico' },
    { value: 'gemini-1.5-pro',     label: 'Gemini 1.5 Pro',     desc: 'Alto rendimiento' },
    { value: 'gemini-1.5-flash',   label: 'Gemini 1.5 Flash',   desc: 'Equilibrio calidad/velocidad' },
  ],
  unknown: [
    { value: 'MiniMax-M3.1-Flash', label: 'MiniMax M3.1 Flash', desc: 'Modelo MiniMax por defecto' },
    { value: 'gpt-4o',             label: 'GPT-4o',             desc: 'Más potente, ideal para análisis complejos' },
    { value: 'gpt-4o-mini',        label: 'GPT-4o Mini',        desc: 'Más rápido y económico' },
  ],
}

const DEFAULT_SKILLS = [
  'Diagnóstico diferencial veterinario',
  'Análisis de historial clínico completo',
  'Recomendaciones de tratamiento y medicación',
  'Respuesta a preguntas de tutores de mascotas',
  'Detección de casos urgentes',
  'Comparativa entre casos similares',
]

export type DbPermissions = {
  pets: boolean
  medical_records: boolean
  medications: boolean
  vaccines: boolean
  files: boolean
  vets: boolean
}

const DEFAULT_PERMISSIONS: DbPermissions = {
  pets: true,
  medical_records: true,
  medications: true,
  vaccines: true,
  files: true,
  vets: true,
}

type Agent = {
  id: string
  name: string
  openai_api_key: string | null
  model: string
  system_prompt: string | null
  skills: string[]
  is_active: boolean
  temperature: number
  db_permissions?: DbPermissions | null
}

export default function AgentConfig({ agent: initial, envProvider }: { agent: Agent | null; envProvider?: Provider | null }) {
  const initialProvider = detectProvider(initial?.openai_api_key ?? '', initial?.model, envProvider)
  const resolvedModel = (initialProvider === 'minimax' && (initial?.model?.startsWith('gpt') || !initial?.model))
    ? 'MiniMax-M3.1-Flash'
    : (initial?.model ?? 'MiniMax-M3.1-Flash')

  const [form, setForm] = useState({
    name:            initial?.name ?? 'Dr. VetPlatform',
    openai_api_key:  initial?.openai_api_key ?? '',
    model:           resolvedModel,
    system_prompt:   initial?.system_prompt ?? '',
    skills:          initial?.skills ?? DEFAULT_SKILLS,
    is_active:       initial?.is_active ?? true,
    temperature:     initial?.temperature ?? 0.7,
    db_permissions:  (initial?.db_permissions as DbPermissions) ?? DEFAULT_PERMISSIONS,
  })

  const [newSkill, setNewSkill] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [provider, setProvider] = useState<Provider>(() => detectProvider(initial?.openai_api_key ?? '', initial?.model, envProvider))
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState('')
  const [activeTab, setActiveTab] = useState<'config' | 'chat'>('config')
  const [chatMessages, setChatMessages] = useState<{role:string;content:string}[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  // Async permissions loading state per item key
  const [togglingPermKey, setTogglingPermKey] = useState<string | null>(null)
  const [permSuccessMsg, setPermSuccessMsg] = useState('')

  type AgentForm = typeof form
  const set = <K extends keyof AgentForm>(k: K, v: AgentForm[K]) => setForm(f => ({ ...f, [k]: v }))

  const addSkill = () => {
    if (!newSkill.trim()) return
    set('skills', [...form.skills, newSkill.trim()])
    setNewSkill('')
  }
  const removeSkill = (i: number) => set('skills', form.skills.filter((_, idx) => idx !== i))

  // Save full configuration
  const save = async (): Promise<string | null> => {
    setSaving(true); setError(''); setSaved(false)
    let errMsg: string | null = null
    try {
      const res = await fetch('/api/agent/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name:           form.name,
          openai_api_key: form.openai_api_key || null,
          model:          form.model,
          system_prompt:  form.system_prompt,
          skills:         form.skills,
          is_active:      form.is_active,
          temperature:    form.temperature,
          db_permissions: form.db_permissions,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        errMsg = data?.error ?? `Error ${res.status}`
      }
    } catch (e) {
      errMsg = e instanceof Error ? e.message : String(e)
    }
    setSaving(false)
    if (errMsg) { setError(errMsg); return errMsg }
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
    return null
  }

  // Toggle individual DB permission asynchronously
  const handleToggleDbPermission = async (permKey: keyof DbPermissions) => {
    const currentVal = form.db_permissions[permKey] ?? true
    const nextVal = !currentVal
    
    // Optimistic update
    const updatedPerms = { ...form.db_permissions, [permKey]: nextVal }
    set('db_permissions', updatedPerms)
    setTogglingPermKey(permKey)
    setPermSuccessMsg('')

    try {
      const res = await fetch('/api/agent/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name:           form.name,
          openai_api_key: form.openai_api_key || null,
          model:          form.model,
          system_prompt:  form.system_prompt,
          skills:         form.skills,
          is_active:      form.is_active,
          temperature:    form.temperature,
          db_permissions: updatedPerms,
        }),
      })

      if (!res.ok) {
        // Rollback on error
        set('db_permissions', { ...form.db_permissions, [permKey]: currentVal })
        const data = await res.json().catch(() => null)
        setError(data?.error || 'No se pudo actualizar el permiso')
      } else {
        setPermSuccessMsg('Permiso actualizado correctamente')
        setTimeout(() => setPermSuccessMsg(''), 2500)
      }
    } catch (err) {
      set('db_permissions', { ...form.db_permissions, [permKey]: currentVal })
      setError(err instanceof Error ? err.message : 'Error al actualizar')
    } finally {
      setTogglingPermKey(null)
    }
  }

  // Test AI Key
  const testAgent = async () => {
    const keyToSend = form.openai_api_key?.trim() || (envProvider ? 'use_env' : '')
    if (!keyToSend) {
      setTestResult('Introduce primero la API key o configúrala en GitHub Secrets')
      return
    }
    setTesting(true); setTestResult('Verificando conexión con el modelo...')

    try {
      const res = await fetch('/api/agent/test-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ api_key: keyToSend, model: form.model }),
      })
      const data = await res.json()
      setTestResult(res.ok ? `Conexión exitosa: ${data.reply}` : `Error: ${data.error}`)
    } catch (e) {
      setTestResult('Error de conexión: ' + (e instanceof Error ? e.message : String(e)))
    }
    setTesting(false)
  }

  const sendChat = async () => {
    if (!chatInput.trim() || chatLoading) return
    const msg = chatInput.trim()
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', content: msg }])
    setChatLoading(true)
    try {
      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ message: msg, history: chatMessages, test: true }),
      })
      const data = await res.json()
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.reply || data.error || 'Error' }])
    } catch (e) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Error: ' + (e instanceof Error ? e.message : String(e)) }])
    }
    setChatLoading(false)
  }

  const inp = "w-full px-3 py-2.5 text-sm border rounded-xl outline-none transition"
  const inpS = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }
  const f = {
    onFocus: (e: { currentTarget: HTMLInputElement }) => { e.currentTarget.style.borderColor = 'var(--vp-coral)' },
    onBlur:  (e: { currentTarget: HTMLInputElement }) => { e.currentTarget.style.borderColor = 'var(--vp-border)' },
  }

  const dbModulesConfig: { key: keyof DbPermissions; label: string; desc: string; icon: React.ElementType }[] = [
    { key: 'pets',            label: 'Mascotas',          desc: 'Expedientes, raza, edad, peso y sexo',      icon: PawPrint },
    { key: 'medical_records', label: 'Historial Clínico', desc: 'Consultas, diagnósticos y tratamientos',   icon: ClipboardList },
    { key: 'medications',     label: 'Medicamentos',      desc: 'Recetas y posología previa',               icon: Pill },
    { key: 'vaccines',        label: 'Vacunas',           desc: 'Esquema y registros de vacunación',       icon: Syringe },
    { key: 'files',           label: 'Archivos',          desc: 'Documentos e informes adjuntos',           icon: Paperclip },
    { key: 'vets',            label: 'Veterinarios',      desc: 'Perfiles profesionales y directores',     icon: Stethoscope },
  ]

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b" style={{ borderColor: 'var(--vp-border)' }}>
        {[['config','Configuración'],['chat','Probar agente']].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key as 'config' | 'chat')}
            className="px-5 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer border-none bg-transparent"
            style={{
              borderColor: activeTab === key ? 'var(--vp-coral)' : 'transparent',
              color: activeTab === key ? 'var(--vp-coral)' : 'var(--vp-muted)',
            }}>{label}</button>
        ))}
      </div>

      {/* ── TAB CONFIGURACIÓN ── */}
      {activeTab === 'config' && (
        <div className="space-y-5">

          {/* Identidad */}
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <h3 className="font-semibold text-sm mb-4 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
              <Bot size={18} className="text-slate-500" />
              Identidad del Agente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>Nombre</label>
                <input value={form.name} onChange={e => set('name', e.target.value)} className={inp} style={inpS} {...f} placeholder="Dr. VetPlatform" />
              </div>
              <div className="flex items-end gap-3">
                <label className="flex items-center gap-2 cursor-pointer mb-2">
                  <div onClick={() => set('is_active', !form.is_active)}
                    className="relative w-11 h-6 rounded-full transition cursor-pointer"
                    style={{ background: form.is_active ? 'var(--vp-coral)' : '#d1d5db' }}>
                    <div className="absolute top-0.5 transition-all rounded-full bg-white w-5 h-5"
                      style={{ left: form.is_active ? '22px' : '2px' }} />
                  </div>
                  <span className="text-sm font-medium" style={{ color: 'var(--vp-ink)' }}>
                    {form.is_active ? 'Agente activo' : 'Agente inactivo'}
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* API Key & Modelo (Cero Datos Sensibles en Navegador - Servidor Seguro) */}
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-600" />
                <h3 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)', margin: 0 }}>Credenciales & Modelo LLM</h3>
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
                      Clave de API detectada desde <strong>GitHub Secrets / Servidor</strong>: <span className="font-bold underline">{PROVIDER_LABEL[envProvider]}</span>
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
                  onClick={testAgent} 
                  disabled={testing || saving}
                  className="btn-vp px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-1.5 border-none"
                >
                  {testing ? <Loader2 size={13} className="animate-spin" /> : null}
                  <span>{testing ? 'Probando...' : 'Verificar Conexión'}</span>
                </button>
              </div>

              {testResult && (
                <div className={`text-xs px-3 py-2.5 rounded-xl border flex items-center gap-2 ${
                  testResult.startsWith('Conexión exitosa') 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60' 
                    : 'bg-rose-50 text-rose-800 border-rose-200/60'
                }`}>
                  {testResult.startsWith('Conexión exitosa') ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  <span>{testResult}</span>
                </div>
              )}

              {/* Selector de Proveedor */}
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
                        onClick={() => {
                          setProvider(p)
                          const models = PROVIDER_MODELS[p]
                          if (models && models.length > 0) {
                            set('model', models[0].value)
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span>{PROVIDER_LABEL[p]}</span>
                        {isEnvActive && (
                          <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-800'}`}>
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
                    <button key={m.value} type="button" onClick={() => set('model', m.value)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        form.model === m.value 
                          ? 'border-rose-300 bg-rose-50/60 text-rose-700 shadow-2xs' 
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                      }`}>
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
                <input type="range" min="0" max="1" step="0.1" value={form.temperature}
                  onChange={e => set('temperature', parseFloat(e.target.value))}
                  className="w-full accent-rose-600 cursor-pointer" />
              </div>
            </div>
          </div>

          {/* System Prompt */}
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <h3 className="font-semibold text-sm mb-1 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
              <Sliders size={18} className="text-slate-500" />
              Prompt del Sistema
            </h3>
            <p className="text-xs mb-3 text-slate-400">Define la personalidad, tono y comportamiento del agente</p>
            <textarea value={form.system_prompt} onChange={e => set('system_prompt', e.target.value)}
              rows={6} placeholder="Vacío: se usa el prompt por defecto de la plataforma"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 transition-all resize-none text-slate-800 bg-white" />
          </div>

          {/* Skills */}
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: 'var(--vp-border)' }}>
            <h3 className="font-semibold text-sm mb-1 flex items-center gap-2" style={{ color: 'var(--vp-ink)' }}>
              <Zap size={18} className="text-amber-500" />
              Habilidades del Agente
            </h3>
            <p className="text-xs mb-4 text-slate-400">Se incluyen en el contexto para guiar el comportamiento</p>
            <ul className="space-y-2 mb-3">
              {form.skills.map((skill: string, i: number) => (
                <li key={i} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <Zap size={14} className="text-amber-500 shrink-0" />
                  <span className="flex-1 text-xs font-medium text-slate-800">{skill}</span>
                  <button onClick={() => removeSkill(i)} className="p-1 text-slate-400 hover:text-rose-600 transition-colors border-none bg-transparent cursor-pointer">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input value={newSkill} onChange={e => setNewSkill(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Nueva habilidad…" className={`${inp} flex-1`} style={inpS} {...f} />
              <button onClick={addSkill} className="btn-vp px-4 text-xs font-semibold rounded-xl cursor-pointer">
                Agregar
              </button>
            </div>
          </div>

          {/* ACCESO A BASE DE DATOS */}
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

            {/* Grid de Permisos Asíncronos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {dbModulesConfig.map(module => {
                const isEnabled = form.db_permissions[module.key] ?? true
                const isToggling = togglingPermKey === module.key
                const IconComponent = module.icon

                return (
                  <div
                    key={module.key}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      isEnabled 
                        ? 'bg-white border-slate-200/80 shadow-2xs' 
                        : 'bg-slate-50/50 border-slate-100 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isEnabled ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-400'
                        }`}>
                          <IconComponent size={18} />
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-slate-900">{module.label}</h4>
                          <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{module.desc}</p>
                        </div>
                      </div>

                      {/* Asynchronous Toggle Switch */}
                      <div className="flex items-center shrink-0">
                        {isToggling ? (
                          <Loader2 size={16} className="animate-spin text-rose-600" />
                        ) : (
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={() => handleToggleDbPermission(module.key)}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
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

          {/* Guardar Todo */}
          {error && (
            <div className="text-xs p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/60 flex items-center gap-1.5">
              <XCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-4 pt-2">
            <button onClick={save} disabled={saving} className="btn-vp px-8 py-3 text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              <span>{saving ? 'Guardando...' : 'Guardar configuración completa'}</span>
            </button>
            {saved && (
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200/60 flex items-center gap-1.5">
                <CheckCircle2 size={14} /> Configuración guardada
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── TAB CHAT ── */}
      {activeTab === 'chat' && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm flex flex-col" style={{ height: '60vh' }}>
          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatMessages.length === 0 && (
              <div className="text-center py-12">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
                  <Sparkles size={24} />
                </div>
                <p className="text-sm font-bold text-slate-900">Habla con {form.name}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Prueba con: "Analiza el historial del paciente" o "¿Qué síntomas indican infección?"
                </p>
              </div>
            )}
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-2xs"
                  style={{
                    background: m.role === 'user' ? 'var(--vp-coral)' : '#f8fafc',
                    color: m.role === 'user' ? '#fff' : '#0f172a',
                    borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                    border: m.role === 'user' ? 'none' : '1px solid #f1f5f9',
                  }}>
                  {m.role === 'assistant' && (
                    <p className="text-xs font-bold mb-1 flex items-center gap-1 text-rose-600">
                      <Sparkles size={11} /> {form.name}
                    </p>
                  )}
                  <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{m.content}</p>
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl text-xs bg-slate-100 text-slate-500 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-rose-600" />
                  <span>Analizando información...</span>
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-slate-100 p-4 flex gap-3 bg-slate-50/50">
            <input value={chatInput} onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendChat())}
              placeholder="Pregunta algo al agente... (Enter para enviar)"
              className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-rose-500 transition-all text-slate-800 bg-white" />
            <button onClick={sendChat} disabled={chatLoading || !chatInput.trim()}
              className="btn-vp px-5 py-2.5 text-sm font-semibold rounded-xl disabled:opacity-50 flex items-center gap-2 cursor-pointer">
              <Send size={15} />
              <span>Enviar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
