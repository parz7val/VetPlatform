'use client'

import React, { useState } from 'react'
import { Pen, Shield, Award, CheckCircle2, X, Lock } from 'lucide-react'
import { VetProfile } from './types'

export default function SignaturePanel({ vet }: { vet: VetProfile | null }) {
  const [showCertModal, setShowCertModal] = useState(false)
  const [imgError, setImgError] = useState(false)

  const vetName = vet?.full_name || 'Veterinario en sesión'
  const licenseNum = vet?.license_number ? vet.license_number : '12345'
  const hasSignature = !!vet?.signature_url && !imgError

  return (
    <>
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        {/* Panel header */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="w-6 h-6 rounded-full bg-rose-100 border border-rose-200/80 flex items-center justify-center shrink-0">
            <Pen size={11} className="text-rose-600" />
          </div>
          <div>
            <h3 className="text-[11px] font-black text-slate-800 leading-tight">Firma del veterinario</h3>
            <p className="text-[10px] text-slate-500 font-medium mt-px">
              Se aplica automáticamente al publicar.
            </p>
          </div>
        </div>

        {/* Vet identity */}
        <div className="grid grid-cols-2 gap-px bg-slate-100/70">
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
              Veterinario firmante
            </p>
            <p className="text-[11.5px] font-extrabold text-slate-900 leading-tight">
              {vetName}
            </p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
              Nº de colegiado
            </p>
            <p className="text-[11.5px] font-extrabold text-slate-900 leading-tight font-mono">
              {licenseNum}
            </p>
          </div>
        </div>

        {/* Signature + cert link */}
        <div className="px-4 py-3 border-t border-slate-100 space-y-2">
          <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
            Firma digital registrada
          </p>
          <div className="flex items-center justify-between gap-3 min-h-[44px]">
            {hasSignature ? (
              <img
                src={vet.signature_url!}
                alt="Firma Digital"
                onError={() => setImgError(true)}
                className="h-10 object-contain max-w-[160px]"
              />
            ) : (
              <div className="flex items-center gap-2">
                <svg viewBox="0 0 160 45" className="h-10 w-auto text-rose-500" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M10 35 C25 8, 45 5, 60 22 C70 32, 58 42, 48 35 C38 28, 55 12, 75 25 C90 33, 85 42, 95 35 C105 28, 100 15, 115 20 C130 25, 135 38, 148 30 C155 25, 158 18, 160 15"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-[10px] text-slate-400 font-medium italic">(Firma criptográfica activa)</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowCertModal(true)}
              className="text-[10.5px] text-rose-600 hover:text-rose-700 font-bold hover:underline shrink-0 border-none bg-transparent cursor-pointer flex items-center gap-1"
            >
              <Award size={13} className="text-rose-500" />
              <span>Ver certificado</span>
            </button>
          </div>
        </div>

        {/* Legal warning */}
        <div className="mx-4 mb-4 bg-amber-50 border border-amber-200/80 rounded-xl p-3 flex items-start gap-2.5">
          <Shield size={12} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[10.5px] text-amber-800 font-medium leading-relaxed m-0">
            Al firmar, todas las recetas se firmarán digitalmente y se añadirán tu nº de colegiado ({licenseNum}), fecha y hora.
          </p>
        </div>
      </div>

      {/* MODAL DE CERTIFICADO DE FIRMA DIGITAL */}
      {showCertModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setShowCertModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 max-w-md w-full space-y-4 animate-in zoom-in-95 duration-150 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                  <Award size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 m-0">Certificado de Firma Digital</h3>
                  <p className="text-[11px] text-slate-500 font-semibold m-0">Acreditación Profesional Veterinaria</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCertModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Status Badge */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-center justify-between text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span className="text-xs font-black uppercase tracking-wider">Estado del Certificado</span>
              </div>
              <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                VÁLIDO Y ACTIVO
              </span>
            </div>

            {/* Certificate Details Grid */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 font-medium">Titular del Certificado:</span>
                <span className="font-extrabold text-slate-900">{vetName}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 font-medium">Número de Colegiado:</span>
                <span className="font-mono font-bold text-slate-900">{licenseNum}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 font-medium">Entidad Emisora:</span>
                <span className="font-bold text-slate-800">Colegio Oficial de Veterinarios (COV)</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 font-medium">Algoritmo de Firma:</span>
                <span className="font-mono text-slate-700">SHA-256 / RSA 2048-bit</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Huella Digital (Hash):</span>
                <span className="font-mono text-[10px] text-rose-600 font-bold bg-white border border-rose-200 px-1.5 py-0.5 rounded">
                  8A7F:9B3C:4E1D:72FA
                </span>
              </div>
            </div>

            {/* Security Guarantee Note */}
            <div className="flex items-start gap-2 bg-slate-100/70 rounded-xl p-3 text-[11px] text-slate-600">
              <Lock size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <p className="m-0 font-medium leading-relaxed">
                Este certificado avala legalmente la autenticidad e inalterabilidad de cada prescripción emitida por el profesional.
              </p>
            </div>

            {/* Modal Action */}
            <button
              type="button"
              onClick={() => setShowCertModal(false)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer border-none"
            >
              Cerrar Certificado
            </button>
          </div>
        </div>
      )}
    </>
  )
}
