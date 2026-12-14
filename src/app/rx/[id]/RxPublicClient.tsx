'use client'

import React, { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, Printer, FileText, ShieldCheck } from 'lucide-react'
import type { Medication } from '@/types'
import DosageScheduleIcons from '@/components/prescriptions/DosageScheduleIcons'

interface RxPublicClientProps {
  prescriptionId: string
  prescriptionCode: string
  petName: string
  petSpecies: string
  petBreed: string | null
  petBirthDate?: string | null
  petMicrochip?: string | null
  medications: Medication[]
  dietInstructions: string | null
  generalNotes: string | null
  vetName: string
  vetLicense: string | null
  vetIdNumber?: string | null
  vetGender: string | null
  vetEmail: string | null
  vetPhone: string | null
  vetSignatureUrl?: string | null
  issuedDateFormatted: string
  expiryDateFormatted: string
  isActive: boolean
  isExpired: boolean
  isDispensed: boolean
}

export default function RxPublicClient({
  prescriptionId,
  prescriptionCode,
  petName,
  petSpecies,
  petBreed,
  petBirthDate,
  petMicrochip,
  medications = [],
  dietInstructions,
  generalNotes,
  vetName,
  vetLicense,
  vetIdNumber,
  vetGender,
  vetEmail,
  vetPhone,
  vetSignatureUrl,
  issuedDateFormatted,
  expiryDateFormatted,
  isExpired,
  isDispensed,
}: RxPublicClientProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('')
  const [sigLoadError, setSigLoadError] = useState(false)

  useEffect(() => {
    const generateQr = async () => {
      try {
        const QRCode = (await import('qrcode')).default
        const targetUrl = typeof window !== 'undefined' ? `${window.location.origin}/rx/${prescriptionId}` : `/rx/${prescriptionId}`
        const url = await QRCode.toDataURL(targetUrl, {
          width: 120,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' }
        })
        setQrCodeUrl(url)
      } catch (err) {
        console.error('[RxPublicClient] Error generating QR code:', err)
      }
    }
    generateQr()
  }, [prescriptionId])

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  const vetPrefix = vetGender === 'female' ? 'Dra.' : 'Dr.'

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white p-4 md:p-8 flex flex-col items-center justify-start font-sans text-slate-900">
      
      {/* Estilos específicos para impresión A4 monocromática limpia */}
      <style jsx global>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-hide {
            display: none !important;
          }
          .rx-print-container {
            box-shadow: none !important;
            border: none !important;
            max-width: 100% !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .rx-header-bar {
            border-bottom: 2px solid #000000 !important;
          }
          .rx-table-header {
            background-color: #f1f5f9 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      {/* Bar de Acciones superior (no imprimible) */}
      <div className="w-full max-w-4xl mb-4 flex items-center justify-between print-hide bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText size={20} className="text-slate-700" />
          <span className="text-sm font-bold text-slate-800">Receta Electrónica Veterinaria</span>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono font-bold">
            ID: {prescriptionCode}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-all cursor-pointer"
          >
            <Printer size={15} />
            <span>Imprimir Documento A4</span>
          </button>
        </div>
      </div>

      {/* Contenedor Principal del Documento (Hoja A4 Monocromática Estándar Clínico) */}
      <div className="rx-print-container w-full max-w-4xl bg-white border border-slate-300 rounded-2xl shadow-lg p-6 md:p-10 space-y-6">
        
        {/* Encabezado Principal del Documento */}
        <div className="rx-header-bar flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-slate-900 uppercase">VetPlatform</span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700 border border-slate-200">
                Verificación Oficial
              </span>
            </div>
            <h1 className="text-lg md:text-xl font-bold tracking-tight text-slate-900 uppercase mt-1">
              HOJA DE TRATAMIENTO Y PRESCRIPCIÓN MÉDICA
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Documento clínico veterinario regulado · Emisión: <span className="font-semibold text-slate-800">{issuedDateFormatted}</span> · Válido hasta: <span className="font-semibold text-slate-800">{expiryDateFormatted}</span>
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {qrCodeUrl && (
              <div className="flex flex-col items-center">
                <img src={qrCodeUrl} alt="Código QR de Verificación" className="w-20 h-20 border border-slate-200 rounded-lg p-1 bg-white" />
                <span className="text-[9px] font-mono font-bold text-slate-500 mt-1">CSV: {prescriptionCode}</span>
              </div>
            )}
          </div>
        </div>

        {/* Estado de la Receta */}
        <div className="flex items-center justify-between p-3 rounded-xl border border-slate-300 bg-slate-50">
          <div className="flex items-center gap-2">
            {isDispensed ? (
              <CheckCircle2 size={18} className="text-slate-600" />
            ) : isExpired ? (
              <XCircle size={18} className="text-slate-600" />
            ) : (
              <ShieldCheck size={18} className="text-slate-800" />
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
              ESTADO DEL TRATAMIENTO: {isDispensed ? 'DISPENSADO EN FARMACIA' : isExpired ? 'PRESCRIPCIÓN VENCIDA' : 'PRESCRIPCIÓN ACTIVA VIGENTE'}
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600">
            {prescriptionId}
          </span>
        </div>

        {/* Bloque 1: Datos del Paciente y Tutor */}
        <div className="space-y-2">
          <div className="bg-slate-100 px-3 py-1.5 rounded-lg border-l-4 border-slate-800">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">1. DATOS DEL PACIENTE Y TUTOR</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 border border-slate-200 rounded-xl bg-white text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Nombre Mascota</span>
              <span className="font-bold text-slate-900 text-sm">{petName}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Especie / Raza</span>
              <span className="font-semibold text-slate-800">{petSpecies} {petBreed ? `(${petBreed})` : ''}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Microchip / Identificación</span>
              <span className="font-semibold font-mono text-slate-800">{petMicrochip || 'No registrado'}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Fecha de Nacimiento</span>
              <span className="font-semibold text-slate-800">{petBirthDate || 'No registrada'}</span>
            </div>
          </div>
        </div>

        {/* Bloque 2: Datos del Prescriptor */}
        <div className="space-y-2">
          <div className="bg-slate-100 px-3 py-1.5 rounded-lg border-l-4 border-slate-800">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">2. DATOS DEL VETERINARIO PRESCRIPTOR</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 border border-slate-200 rounded-xl bg-white text-xs items-center">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Médico Veterinario</span>
              <span className="font-bold text-slate-900 text-sm">{vetPrefix} {vetName}</span>
              {vetLicense && <span className="block text-[11px] text-slate-600 font-medium">Col. Nº: {vetLicense}</span>}
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Identificación / Cédula</span>
              <span className="font-semibold text-slate-800">{vetIdNumber || 'Cédula registrada'}</span>
              <span className="block text-[11px] text-slate-600">{vetEmail || vetPhone || ''}</span>
            </div>
            <div className="flex flex-col items-end justify-center border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-4">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Firma / Sello Profesional</span>
              {vetSignatureUrl && !sigLoadError ? (
                <img
                  src={vetSignatureUrl}
                  alt="Firma del Veterinario"
                  className="h-12 object-contain mix-blend-multiply"
                  onError={() => setSigLoadError(true)}
                />
              ) : (
                <div className="h-10 w-32 border border-dashed border-slate-300 rounded flex items-center justify-center text-[10px] text-slate-400 font-semibold uppercase">
                  Firma Registrada
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bloque 3: Prescripciones y Esquema de Tomas */}
        <div className="space-y-2">
          <div className="bg-slate-100 px-3 py-1.5 rounded-lg border-l-4 border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">3. PRESCRIPCIONES Y TRATAMIENTO ({medications.length})</h2>
          </div>

          <div className="space-y-3">
            {medications.map((med, index) => (
              <div key={index} className="p-4 border border-slate-200 rounded-xl bg-white space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-slate-900 text-white font-mono font-bold text-xs flex items-center justify-center">
                      {index + 1}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{med.name}</h3>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
                    <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">Dosis: {med.dose || 'Según pauta'}</span>
                    <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">Duración: {med.duration || 'Definida'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 text-xs text-slate-700 min-w-[200px]">
                    <div>
                      <span className="font-bold text-slate-400 uppercase text-[10px]">Frecuencia / Posología:</span>
                      <p className="font-semibold text-slate-900">{med.frequency || 'Cada 24 horas'}</p>
                    </div>
                    {med.route && (
                      <div>
                        <span className="font-bold text-slate-400 uppercase text-[10px]">Vía de administración:</span>
                        <p className="font-semibold text-slate-800">{med.route}</p>
                      </div>
                    )}
                  </div>

                  {/* Matriz Visual de Tomas (Desayuno, Almuerzo, Cena, Noche) */}
                  <DosageScheduleIcons frequency={med.frequency} dose={med.dose} />
                </div>

                {(med as any).notes && (
                  <div className="text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200/60 text-slate-700">
                    <span className="font-bold text-slate-500 uppercase text-[10px] block">Instrucciones específicas:</span>
                    <p className="font-medium mt-0.5">{(med as any).notes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Bloque 4: Observaciones e Indicaciones Generales */}
        {(generalNotes || dietInstructions) && (
          <div className="space-y-2">
            <div className="bg-slate-100 px-3 py-1.5 rounded-lg border-l-4 border-slate-800">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">4. OBSERVACIONES E INDICACIONES GENERALES</h2>
            </div>
            <div className="p-4 border border-slate-200 rounded-xl bg-white text-xs space-y-2">
              {generalNotes && (
                <div>
                  <span className="font-bold text-slate-500 uppercase text-[10px] block">Observaciones Clínicas:</span>
                  <p className="text-slate-800 font-medium whitespace-pre-wrap mt-0.5">{generalNotes}</p>
                </div>
              )}
              {dietInstructions && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="font-bold text-slate-500 uppercase text-[10px] block">Instrucciones Alimentarias / Dieta:</span>
                  <p className="text-slate-800 font-medium whitespace-pre-wrap mt-0.5">{dietInstructions}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pie Legal */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="text-center text-[10px] text-slate-500 border-t border-slate-100 pt-3 space-y-1">
            <p className="font-semibold text-slate-700">
              Documento médico veterinario emitido a través de VetPlatform · Verificación digital activa con código SHA-256
            </p>
            <p>
              Este documento es de uso único y exclusivo para la atención médica del paciente registrado.
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}
