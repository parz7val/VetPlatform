'use client'

import React, { useState, useEffect } from 'react'
import { X, User, Mail, Phone, Calendar, Shield, ExternalLink, Trash2, Loader2, FlaskConical, CheckCircle2, History, Clock } from 'lucide-react'
import { toggleUserTesterStatus, deleteUserAccount, getUserAuditLogs, getUserPlanAndAiData, updateUserPlanAndAiQuota } from './actions'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Sparkles, Layers, Zap } from 'lucide-react'

export type DrawerUser = {
  id: string
  user_id: string
  full_name: string
  email: string
  phone: string | null
  avatar_url: string | null
  role: string
  is_tester: boolean
  created_at: string | null
}

export type AuditLogItem = {
  id: string
  action: string
  old_values: any
  new_values: any
  created_at: string
}

interface UserProfileDrawerProps {
  user: DrawerUser | null
  isOpen: boolean
  onClose: () => void
}

export default function UserProfileDrawer({ user, isOpen, onClose }: UserProfileDrawerProps) {
  const [isTester, setIsTester] = useState<boolean>(false)
  const [isToggling, setIsToggling] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])
  const [loadingLogs, setLoadingLogs] = useState(false)
  const router = useRouter()

  // Estado para Plan y Gobernanza IA
  const [planData, setPlanData] = useState<any>(null)
  const [loadingPlan, setLoadingPlan] = useState(false)
  const [savingPlan, setSavingPlan] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState<string>('')
  const [trialEndsAt, setTrialEndsAt] = useState<string>('')
  const [tokenQuota, setTokenQuota] = useState<number>(100000)
  const [ocrQuota, setOcrQuota] = useState<number>(15)
  const [isUnlimitedAi, setIsUnlimitedAi] = useState<boolean>(false)
  const [planSuccessMsg, setPlanSuccessMsg] = useState('')

  const loadPlanAndAi = async (userId: string) => {
    setLoadingPlan(true)
    const res = await getUserPlanAndAiData(userId)
    if (res.success) {
      setPlanData(res)
      setSelectedPlanId(res.currentPlanId || '')
      setTrialEndsAt(res.override?.trial_ends_at ? res.override.trial_ends_at.slice(0, 10) : '')
      setTokenQuota(res.override?.monthly_token_quota ?? 100000)
      setOcrQuota(res.override?.monthly_ocr_quota ?? 15)
      setIsUnlimitedAi(Boolean(res.override?.is_unlimited_ai))
    }
    setLoadingPlan(false)
  }

  const loadLogs = async (userId: string) => {
    setLoadingLogs(true)
    const res = await getUserAuditLogs(userId)
    if (res.success && res.logs) {
      setAuditLogs(res.logs)
    }
    setLoadingLogs(false)
  }

  useEffect(() => {
    if (user && isOpen) {
      setIsTester(!!user.is_tester)
      setErrorMsg('')
      setPlanSuccessMsg('')
      const targetUserId = user.user_id || user.id
      loadLogs(targetUserId)
      loadPlanAndAi(targetUserId)
    }
  }, [user, isOpen])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !user) return null

  const targetUserId = user.user_id || user.id

  const handleToggleTester = async () => {
    setIsToggling(true)
    setErrorMsg('')
    const nextValue = !isTester
    setIsTester(nextValue)

    const res = await toggleUserTesterStatus(targetUserId, nextValue)
    if (!res.success) {
      setIsTester(!nextValue) // Rollback
      setErrorMsg(res.error || 'No se pudo actualizar el estado.')
    } else {
      loadLogs(targetUserId)
      router.refresh()
    }
    setIsToggling(false)
  }

  const handleDelete = async () => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar permanentemente a ${user.full_name}? Esta acción es irreversible.`)) {
      return
    }
    setIsDeleting(true)
    setErrorMsg('')
    const res = await deleteUserAccount(targetUserId)
    if (res.success) {
      onClose()
      router.refresh()
    } else {
      setErrorMsg(res.error || 'Ocurrió un error al eliminar el usuario.')
      setIsDeleting(false)
    }
  }

  const handleSavePlanAndAi = async () => {
    setSavingPlan(true)
    setErrorMsg('')
    setPlanSuccessMsg('')
    const safeTrialDate = trialEndsAt && !isNaN(new Date(trialEndsAt).getTime())
      ? new Date(trialEndsAt).toISOString()
      : null

    const res = await updateUserPlanAndAiQuota(targetUserId, {
      planId: selectedPlanId || null,
      trialEndsAt: safeTrialDate,
      monthlyTokenQuota: Number(tokenQuota),
      monthlyOcrQuota: Number(ocrQuota),
      isUnlimitedAi: Boolean(isUnlimitedAi),
      overrideReason: 'Ajuste administrativo superadmin',
    })
    if (res.success) {
      setPlanSuccessMsg('Plan y cuotas actualizados con éxito.')
      loadPlanAndAi(targetUserId)
      router.refresh()
    } else {
      setErrorMsg(res.error || 'Error al guardar configuración de plan e IA.')
    }
    setSavingPlan(false)
  }

  const formattedDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })
    : 'No registrada'

  const roleLabel = user.role === 'veterinarian' ? 'Veterinario'
                  : user.role === 'pet_owner' ? 'Tutor de Mascota'
                  : user.role === 'superadmin' ? 'Super Admin'
                  : user.role

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Overlay backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-100 animate-in slide-in-from-right duration-300">
          
          {/* Header */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <User size={18} className="text-slate-500" />
              Perfil de Usuario
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors cursor-pointer border-none bg-transparent"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            
            {errorMsg && (
              <div className="p-3 bg-rose-50 text-rose-700 border border-rose-200/60 rounded-xl text-xs">
                {errorMsg}
              </div>
            )}

            {/* Profile Header card */}
            <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-gradient-to-b from-slate-50 to-white border border-slate-100 shadow-sm">
              <div className="relative mb-3">
                <div className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center text-lg font-bold shadow-md border-2 border-white ring-2 ring-slate-100 bg-gradient-to-br from-amber-500 to-rose-500 text-white">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                  ) : (
                    getInitials(user.full_name)
                  )}
                </div>
                {isTester && (
                  <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-purple-600 border-2 border-white flex items-center justify-center text-white shadow-sm" title="Usuario Tester">
                    <FlaskConical size={12} />
                  </span>
                )}
              </div>

              <h3 className="font-bold text-lg text-slate-900">{user.full_name}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{user.email}</p>

              {/* Badges container */}
              <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                  user.role === 'veterinarian' 
                    ? 'bg-blue-50 text-blue-700 border border-blue-200/50'
                    : user.role === 'pet_owner'
                    ? 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/50'
                    : 'bg-amber-50 text-amber-700 border border-amber-200/50'
                }`}>
                  <Shield size={13} />
                  {roleLabel}
                </span>

                {isTester ? (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 flex items-center gap-1.5">
                    <FlaskConical size={13} />
                    Usuario Tester
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200/50 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-slate-400" />
                    Usuario Normal
                  </span>
                )}
              </div>
            </div>

            {/* Tester Switch Card */}
            <div className="p-4 rounded-2xl border border-purple-100 bg-purple-50/40 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FlaskConical size={14} className="text-purple-600" />
                  Modo Tester (Pruebas)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Omite pasarelas reales y permite agendar citas de prueba.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {isToggling ? (
                  <Loader2 size={16} className="animate-spin text-purple-600" />
                ) : (
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isTester}
                      onChange={handleToggleTester}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                  </label>
                )}
              </div>
            </div>

            {/* Plan de Suscripción & Gobernanza IA */}
            <div className="p-4 rounded-2xl border border-coral-100 bg-orange-50/20 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers size={14} className="text-coral-500" />
                  Plan & Gobernanza IA
                </p>
                {loadingPlan && <Loader2 size={13} className="animate-spin text-coral-500" />}
              </div>

              {planSuccessMsg && (
                <p className="text-[11px] text-emerald-600 bg-emerald-50 p-2 rounded-lg font-medium">
                  {planSuccessMsg}
                </p>
              )}

              {planData?.aiStats && (
                <div className="grid grid-cols-3 gap-2 py-1">
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block">Tokens (Mes)</span>
                    <span className="text-xs font-bold text-slate-800">{planData.aiStats.tokensUsed.toLocaleString()}</span>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block">Escaneos OCR</span>
                    <span className="text-xs font-bold text-slate-800">{planData.aiStats.ocrScans}</span>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block">Costo USD</span>
                    <span className="text-xs font-bold text-slate-800">${planData.aiStats.costUsd}</span>
                  </div>
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-[11px] font-medium text-slate-600 block mb-1">Plan Asignado</label>
                  <select
                    value={selectedPlanId}
                    onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-coral-500"
                  >
                    <option value="">Plan Básico (Gratuito)</option>
                    {(planData?.availablePlans || []).map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (${Number(p.price_per_seat).toFixed(2)}/mes)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">Prórroga Trial hasta</label>
                    <input
                      type="date"
                      value={trialEndsAt}
                      onChange={(e) => setTrialEndsAt(e.target.value)}
                      className="w-full text-xs p-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">Cuota OCR (mes)</label>
                    <input
                      type="number"
                      min={0}
                      value={ocrQuota}
                      onChange={(e) => setOcrQuota(Number(e.target.value))}
                      className="w-full text-xs p-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-600 flex items-center gap-1 font-medium">
                    <Sparkles size={12} className="text-amber-500" />
                    IA Ilimitada (VIP)
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isUnlimitedAi}
                      onChange={(e) => setIsUnlimitedAi(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleSavePlanAndAi}
                  disabled={savingPlan}
                  className="w-full mt-2 p-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {savingPlan ? <Loader2 size={13} className="animate-spin" /> : <Zap size={13} />}
                  Guardar Plan y Cuotas
                </button>
              </div>
            </div>

            {/* General Information Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Información de contacto</h4>
              
              <div className="p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Mail size={14} className="text-slate-400" />
                    Correo electrónico:
                  </span>
                  <span className="font-medium text-slate-800 select-all">{user.email}</span>
                </div>

                <div className="border-t border-slate-50 pt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Phone size={14} className="text-slate-400" />
                    Teléfono:
                  </span>
                  <span className="font-medium text-slate-800">{user.phone || 'No especificado'}</span>
                </div>

                <div className="border-t border-slate-50 pt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Calendar size={14} className="text-slate-400" />
                    Fecha de registro:
                  </span>
                  <span className="font-medium text-slate-800">{formattedDate}</span>
                </div>
              </div>
            </div>

            {/* Audit Logs Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <History size={13} className="text-slate-400" />
                  Historial de Auditoría
                </h4>
                {loadingLogs && <Loader2 size={12} className="animate-spin text-slate-400" />}
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-2 max-h-48 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">
                    Sin registros de cambios recientes
                  </p>
                ) : (
                  auditLogs.map((log) => {
                    const logDate = new Date(log.created_at).toLocaleString('es-ES', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                    const isTesterChange = log.action === 'toggle_tester'
                    const newTesterVal = log.new_values?.is_tester

                    return (
                      <div key={log.id} className="text-[11px] p-2 bg-white rounded-xl border border-slate-100 flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {isTesterChange 
                              ? `Cambio de estado Tester: ${newTesterVal ? 'Activado' : 'Desactivado'}`
                              : `Actualización de rol: ${log.new_values?.role}`}
                          </p>
                          <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Clock size={10} />
                            {logDate}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Actions Section */}
            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Acciones administrativas</h4>

              {user.role === 'veterinarian' && (
                <Link
                  href={`/directorio/vets/${user.id}`}
                  target="_blank"
                  className="w-full p-3 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 flex items-center justify-between transition-colors text-decoration-none"
                >
                  <span className="flex items-center gap-2">
                    <ExternalLink size={14} className="text-slate-500" />
                    Ver perfil público de veterinario
                  </span>
                  <span className="text-slate-400 text-[10px]">Abrir →</span>
                </Link>
              )}

              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="w-full p-3 rounded-xl border border-rose-200 hover:bg-rose-50 text-xs font-semibold text-rose-600 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer bg-rose-50/30"
              >
                {isDeleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                Eliminar cuenta de usuario
              </button>
            </div>

          </div>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-white transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}
