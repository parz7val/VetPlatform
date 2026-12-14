'use client';
import React, { useState } from 'react';
import { formatDateTime } from '@/lib/utils/date';

export interface ClinicalAddendum {
  id: string;
  body: string;
  created_at: string;
  authorName?: string;
  licenseNumber?: string;
}

export interface ClinicalReportData {
  id?: string;
  historyNumber?: string;
  consultationDate?: string;
  vetName?: string;
  vetLicenseNumber?: string;
  specialty?: string;

  // Datos del paciente
  petName?: string;
  species?: string;
  breed?: string;
  gender?: string;
  age?: string;
  weight?: string;
  microchip?: string;
  ownerName?: string;
  ownerPhone?: string;

  // Antecedentes
  antecedents?: string[];

  // Secciones clínicas
  reasonForVisit?: string;
  evolution?: string;
  primaryDiagnosis?: string;
  secondaryDiagnoses?: string[];
  treatmentPlan?: string[];

  // Adendas clínicas inmutables
  addenda?: ClinicalAddendum[];

  // Alta
  dischargeType?: 'domiciliaria' | 'hospitalizacion' | 'remision' | string;
  vetSignatureUrl?: string;
}

interface ClinicalReportDocumentProps {
  data: ClinicalReportData;
}

export const ClinicalReportDocument: React.FC<ClinicalReportDocumentProps> = ({ data }) => {
  const {
    historyNumber = data.historyNumber || (data.id ? `${new Date().getFullYear()}-${data.id.substring(0, 6).toUpperCase()}` : undefined),
    consultationDate,
    vetName,
    vetLicenseNumber,
    specialty,
    petName,
    species,
    breed,
    gender,
    age,
    weight,
    microchip,
    ownerName,
    ownerPhone,
    antecedents,
    reasonForVisit,
    evolution,
    primaryDiagnosis,
    secondaryDiagnoses,
    treatmentPlan,
    dischargeType,
    vetSignatureUrl,
  } = data;

  const safeAntecedents = Array.isArray(antecedents) ? antecedents : (typeof antecedents === 'string' && antecedents ? [antecedents] : []);
  const safeSecondaryDiagnoses = Array.isArray(secondaryDiagnoses) ? secondaryDiagnoses : (typeof secondaryDiagnoses === 'string' && secondaryDiagnoses ? [secondaryDiagnoses] : []);
  const safeTreatmentPlan = Array.isArray(treatmentPlan) ? treatmentPlan : (typeof treatmentPlan === 'string' && treatmentPlan ? [treatmentPlan] : []);

  const [selectedDischarge, setSelectedDischarge] = useState<string>(dischargeType || 'domiciliaria');
  const [imgError, setImgError] = useState(false);

  return (
    <div className="report-container-wrapper font-sans text-slate-900 bg-white min-h-[1020px] w-full max-w-[800px] mx-auto p-6 md:p-10 shadow-lg print:shadow-none print:p-0 print:m-0 print:w-full print:max-w-none">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm 10mm 12mm;
          }
          body {
            background-color: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .report-container-wrapper {
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }
        }
      `}</style>

      {/* HEADER SECTION */}
      <header className="pb-2 mb-3 border-b-2 space-y-2" style={{ borderColor: 'var(--vp-coral)' }}>
        {/* 1. TOP HIERARCHY: DOCUMENT TITLE */}
        <div className="text-center pb-1 border-b border-slate-100">
          <h1 className="text-base md:text-lg font-black tracking-widest uppercase leading-none" style={{ color: 'var(--vp-coral)' }}>
            INFORME CLÍNICO VETERINARIO
          </h1>
        </div>

        {/* 2. MAIN HEADER ROW: LOGO ONLY (LEFT) & COMPRESSED METADATA TABLE (RIGHT) */}
        <div className="flex flex-row justify-between items-center gap-4">
          {/* LOGO ONLY (Text removed as requested) */}
          <div className="flex items-center shrink-0">
            <img
              src="/logo-vp.png"
              alt="VetPlatform"
              className="w-12 h-12 rounded-full object-cover shrink-0"
            />
          </div>

          {/* COMPRESSED & WIDER METADATA TABLE */}
          <div className="flex-1 max-w-[640px]">
            <table className="w-full text-[10px] border-collapse border border-slate-300 rounded overflow-hidden">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="font-semibold bg-slate-50 px-2 py-0.5 border-r border-slate-300 text-slate-700 whitespace-nowrap">Nº Historia Clínica:</td>
                  <td className="px-2 py-0.5 text-slate-800 font-bold border-r border-slate-200 whitespace-nowrap">{historyNumber || '—'}</td>
                  <td className="font-semibold bg-slate-50 px-2 py-0.5 border-r border-slate-300 text-slate-700 whitespace-nowrap">Fecha de consulta:</td>
                  <td className="px-2 py-0.5 text-slate-800 font-medium whitespace-nowrap">{consultationDate || '—'}</td>
                </tr>
                <tr>
                  <td className="font-semibold bg-slate-50 px-2 py-0.5 border-r border-slate-300 text-slate-700 whitespace-nowrap">Veterinario resp.:</td>
                  <td className="px-2 py-0.5 text-slate-800 font-medium border-r border-slate-200 whitespace-nowrap">{vetName || '—'}</td>
                  <td className="font-semibold bg-slate-50 px-2 py-0.5 border-r border-slate-300 text-slate-700 whitespace-nowrap">Nº Colegiado / Esp.:</td>
                  <td className="px-2 py-0.5 text-slate-800 font-medium whitespace-nowrap">
                    {vetLicenseNumber || '—'}{specialty ? ` • ${specialty}` : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </header>

      {/* SECCIÓN: DATOS DEL PACIENTE */}
      <section className="mt-4 pt-2 pb-3 border-b border-slate-200">
        <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-2">DATOS DEL PACIENTE</h3>
        <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs">
          <div className="space-y-1">
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Nombre:</span><span className="text-slate-900">{petName || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Especie:</span><span className="text-slate-900">{species || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Raza:</span><span className="text-slate-900">{breed || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Sexo:</span><span className="text-slate-900">{gender || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Edad:</span><span className="text-slate-900">{age || '—'}</span></div>
          </div>
          <div className="space-y-1">
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Peso:</span><span className="text-slate-900">{weight || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Microchip:</span><span className="text-slate-900">{microchip || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Propietario:</span><span className="text-slate-900">{ownerName || '—'}</span></div>
            <div className="flex"><span className="font-semibold w-24 text-slate-700">Teléfono:</span><span className="text-slate-900">{ownerPhone || '—'}</span></div>
          </div>
        </div>
      </section>

      {/* SECCIÓN: ANTECEDENTES */}
      {safeAntecedents.length > 0 && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-1.5">ANTECEDENTES</h3>
          <ul className="list-disc list-inside text-xs text-slate-800 space-y-0.5 pl-1">
            {safeAntecedents.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* SECCIÓN: MOTIVO DE CONSULTA */}
      {reasonForVisit && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-1">MOTIVO DE CONSULTA</h3>
          <p className="text-xs text-slate-800 leading-relaxed">{reasonForVisit}</p>
        </section>
      )}

      {/* SECCIÓN: CONSULTA ACTUAL / EVOLUCIÓN */}
      {evolution && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-1">EVOLUCIÓN</h3>
          <p className="text-xs text-slate-800 leading-relaxed justify-start">{evolution}</p>
        </section>
      )}

      {/* SECCIÓN: DIAGNÓSTICO */}
      {(primaryDiagnosis || safeSecondaryDiagnoses.length > 0) && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-1.5">DIAGNÓSTICO</h3>
          <ul className="list-disc list-inside text-xs text-slate-800 space-y-1 pl-1">
            {primaryDiagnosis && (
              <li>
                <span className="font-semibold">Diagnóstico principal:</span> {primaryDiagnosis}
              </li>
            )}
            {safeSecondaryDiagnoses.length > 0 && (
              <li>
                <span className="font-semibold">Diagnósticos secundarios:</span> {safeSecondaryDiagnoses.join(', ')}
              </li>
            )}
          </ul>
        </section>
      )}

      {/* SECCIÓN: TRATAMIENTO, PLAN DE ACTUACIÓN Y RECOMENDACIONES */}
      {safeTreatmentPlan.length > 0 && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-1.5">TRATAMIENTO, PLAN DE ACTUACIÓN Y RECOMENDACIONES</h3>
          <ul className="list-disc list-inside text-xs text-slate-800 space-y-1 pl-1">
            {safeTreatmentPlan.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </section>
      )}

      {/* SECCIÓN: ANEXOS Y ADENDAS CLÍNICAS */}
      {Array.isArray(data.addenda) && data.addenda.length > 0 && (
        <section className="mt-3 pb-3 border-b border-slate-200">
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase">ANEXOS Y ADENDAS CLÍNICAS</h3>
            <span className="text-[9px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 uppercase">Historial Inmutable</span>
          </div>
          <div className="space-y-2">
            {data.addenda.map((addendum, idx) => (
              <div key={addendum.id || idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800">
                <div className="flex justify-between items-center mb-1 text-[10px] text-slate-600 font-semibold border-b border-slate-200 pb-1">
                  <span>Adenda #{idx + 1} — {addendum.authorName || vetName || 'Veterinario'}{addendum.licenseNumber ? ` (Nº Col: ${addendum.licenseNumber})` : ''}</span>
                  <span className="font-normal text-slate-500">
                    {formatDateTime(addendum.created_at) || addendum.created_at}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed text-xs">{addendum.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECCIÓN: ALTA Y FIRMA */}
      <section className="mt-4 pb-4 border-b border-slate-200 flex flex-row justify-between items-start">
        {/* CHECKBOXES DE ALTA */}
        <div className="w-1/2">
          <h3 className="text-xs font-bold text-[#1e3a5f] tracking-wider uppercase mb-2">ALTA</h3>
          <div className="space-y-1.5 text-xs text-slate-800">
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={selectedDischarge === 'domiciliaria'} 
                onChange={() => setSelectedDischarge('domiciliaria')} 
                className="rounded border-slate-400 text-teal-700 focus:ring-0 w-3.5 h-3.5 cursor-pointer" 
              />
              <span>Alta domiciliaria</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={selectedDischarge === 'hospitalizacion'} 
                onChange={() => setSelectedDischarge('hospitalizacion')} 
                className="rounded border-slate-400 text-teal-700 focus:ring-0 w-3.5 h-3.5 cursor-pointer" 
              />
              <span>Hospitalización</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={selectedDischarge === 'remision'} 
                onChange={() => setSelectedDischarge('remision')} 
                className="rounded border-slate-400 text-teal-700 focus:ring-0 w-3.5 h-3.5 cursor-pointer" 
              />
              <span>Remisión a especialista</span>
            </label>
          </div>
        </div>

        {/* FIRMA VETERINARIA */}
        <div className="w-1/2 text-right flex flex-col items-end">
          {vetName && <p className="text-xs font-semibold text-slate-800">{vetName}</p>}
          {vetLicenseNumber && <p className="text-[11px] text-slate-600">Nº Colegiado: {vetLicenseNumber}</p>}
          <div className="mt-1 h-14 w-40 flex items-center justify-center border-b border-slate-400">
            {vetSignatureUrl && !imgError && (
              <img 
                src={vetSignatureUrl} 
                alt="Firma del veterinario" 
                className="max-h-12 object-contain" 
                onError={() => setImgError(true)}
              />
            )}
          </div>
        </div>
      </section>

      {/* FOOTER: PORTAL DEL PACIENTE Y AVISO LEGAL */}
      <footer className="mt-4 pt-2 text-[9px] text-slate-600 leading-tight space-y-1.5 border border-dashed border-slate-300 rounded p-2.5 bg-slate-50/50">
        <p>
          <span className="font-bold text-slate-800">EL PORTAL DEL PACIENTE</span> es un espacio personal desde el que se podrá acceder a la Información Clínica y a los diferentes Servicios de la Clínica de manera on-line, sin necesidad de desplazamientos. En este espacio personal podrá consultar sus citas pendientes o modificarlas, consultar los resultados de pruebas diagnósticas o acceder a sus informes. <a href="https://example.com/portal-cliente" className="text-teal-700 underline" target="_blank" rel="noreferrer">https://example.com/portal-cliente</a>
        </p>
        <p>
          <span className="font-semibold">Para ver receta:</span> acceda dentro de la pestaña de &quot;Mis recetas&quot; al apartado de &quot;receta electrónica&quot;.
        </p>
        <p>
          <span className="font-semibold">Para ver y descargar el volante de una prueba prescrita:</span> consulte en el apartado de &quot;Citas&quot; &gt;&gt; &quot;Mis citas&quot;. El volante se visualizará accediendo al desplegable &quot;Ver detalle&quot;, dentro de la cita de la prueba solicitada.
        </p>
        <p>
          Si le han derivado a urgencias acuda con la notificación de derivación recibida en su mail y preséntela en la admisión del servicio de urgencias.
        </p>
        <p className="text-[8.5px] text-slate-500 italic pt-0.5">
          Le recordamos que sus datos personales son tratados de conformidad con la normativa vigente en materia de protección de datos. Puede consultar la información relativa al tratamiento de sus datos en <a href="https://example.com/politica-privacidad" className="text-teal-700 underline" target="_blank" rel="noreferrer">https://example.com/politica-privacidad</a>
        </p>

        <div className="pt-2 text-center text-[10px] font-semibold text-slate-400">
          1 / 1
        </div>
      </footer>
    </div>
  );
};
