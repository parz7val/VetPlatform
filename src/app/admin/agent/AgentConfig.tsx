'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_SKILLS,
  PROVIDER_MODELS,
  detectProvider,
  type Agent,
  type AgentFormState,
  type DbPermissions,
  type Provider,
} from './components/agentConfigConstants'
import { AgentModelSection } from './components/AgentModelSection'
import { AgentBehaviorAndPermissionsSection } from './components/AgentBehaviorAndPermissionsSection'
import { AgentChatPreviewTab } from './components/AgentChatPreviewTab'

export type { DbPermissions }

export default function AgentConfig({ agent: initial, envProvider }: { agent: Agent | null; envProvider?: Provider | null }) {
  const initialProvider = detectProvider(initial?.openai_api_key ?? '', initial?.model, envProvider)
  const resolvedModel =
    initialProvider === 'minimax' && (initial?.model?.startsWith('gpt') || !initial?.model)
      ? 'MiniMax-M3.1-Flash'
      : initial?.model ?? 'MiniMax-M3.1-Flash'

  const [form, setForm] = useState<AgentFormState>({
    name: initial?.name ?? 'Dr. VetPlatform',
    openai_api_key: initial?.openai_api_key ?? '',
    model: resolvedModel,
    system_prompt: initial?.system_prompt ?? '',
    skills: initial?.skills ?? DEFAULT_SKILLS,
    is_active: initial?.is_active ?? true,
    temperature: initial?.temperature ?? 0.7,
    db_permissions: (initial?.db_permissions as DbPermissions) ?? DEFAULT_PERMISSIONS,
  })

  const [newSkill, setNewSkill] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [provider, setProvider] = useState<Provider>(() =>
    detectProvider(initial?.openai_api_key ?? '', initial?.model, envProvider),
  )
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState('')
  const [activeTab, setActiveTab] = useState<'config' | 'chat'>('config')
  const [chatMessages, setChatMessages] = useState<{ role: string; content: string }[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [togglingPermKey, setTogglingPermKey] = useState<string | null>(null)
  const [permSuccessMsg, setPermSuccessMsg] = useState('')

  const set = <K extends keyof AgentFormState>(k: K, v: AgentFormState[K]) => setForm(f => ({ ...f, [k]: v }))

  const addSkill = () => {
    if (!newSkill.trim()) return
    set('skills', [...form.skills, newSkill.trim()])
    setNewSkill('')
  }
  const removeSkill = (i: number) => set('skills', form.skills.filter((_, idx) => idx !== i))

  const buildPayload = (dbPermissions = form.db_permissions) => ({
    name: form.name,
    openai_api_key: form.openai_api_key || null,
    model: form.model,
    system_prompt: form.system_prompt,
    skills: form.skills,
    is_active: form.is_active,
    temperature: form.temperature,
    db_permissions: dbPermissions,
  })

  const save = async (): Promise<string | null> => {
    setSaving(true); setError(''); setSaved(false)
    let errMsg: string | null = null
    try {
      const res = await fetch('/api/agent/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(buildPayload()),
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

  const handleToggleDbPermission = async (permKey: keyof DbPermissions) => {
    const currentVal = form.db_permissions[permKey] ?? true
    const updatedPerms = { ...form.db_permissions, [permKey]: !currentVal }
    set('db_permissions', updatedPerms)
    setTogglingPermKey(permKey)
    setPermSuccessMsg('')

    try {
      const res = await fetch('/api/agent/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(buildPayload(updatedPerms)),
      })

      if (!res.ok) {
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

  return (
    <div>
      <div className="flex gap-1 mb-6 border-b" style={{ borderColor: 'var(--vp-border)' }}>
        {[['config', 'Configuración'], ['chat', 'Probar agente']].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as 'config' | 'chat')}
            className="px-5 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer border-none bg-transparent"
            style={{
              borderColor: activeTab === key ? 'var(--vp-coral)' : 'transparent',
              color: activeTab === key ? 'var(--vp-coral)' : 'var(--vp-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'config' && (
        <div className="space-y-5">
          <AgentModelSection
            form={form}
            provider={provider}
            envProvider={envProvider}
            testing={testing}
            saving={saving}
            testResult={testResult}
            onSetField={set}
            onSelectProvider={p => {
              setProvider(p)
              const models = PROVIDER_MODELS[p]
              if (models && models.length > 0) set('model', models[0].value)
            }}
            onTestAgent={testAgent}
          />

          <AgentBehaviorAndPermissionsSection
            form={form}
            newSkill={newSkill}
            togglingPermKey={togglingPermKey}
            permSuccessMsg={permSuccessMsg}
            onNewSkillChange={setNewSkill}
            onAddSkill={addSkill}
            onRemoveSkill={removeSkill}
            onSystemPromptChange={val => set('system_prompt', val)}
            onToggleDbPermission={handleToggleDbPermission}
          />

          {error && (
            <div className="text-xs p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/60 flex items-center gap-1.5">
              <XCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-4 pt-2">
            <button
              onClick={save}
              disabled={saving}
              className="btn-vp px-8 py-3 text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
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

      {activeTab === 'chat' && (
        <AgentChatPreviewTab
          agentName={form.name}
          messages={chatMessages}
          chatInput={chatInput}
          chatLoading={chatLoading}
          onInputChange={setChatInput}
          onSend={sendChat}
        />
      )}
    </div>
  )
}
