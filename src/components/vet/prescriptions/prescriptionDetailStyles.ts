import type { Medication } from '@/types'

export type PrescriptionDetail = {
  id: string
  pet_id: string
  vet_id: string
  diet_instructions: string | null
  general_notes: string | null
  created_at: string
  medications: Medication[]
  pets: {
    id: string
    name: string
    species: string
    breed: string | null
    birth_date: string | null
    weight: number | null
  } | null
  profiles: {
    full_name: string
    email: string
    phone: string | null
    gender?: string | null
    signature_url?: string | null
    license_number?: string | null
  } | null
}

export function getPrescriptionSpeciesLabel(species: string) {
  switch (species) {
    case 'dog': return 'Perro'
    case 'cat': return 'Gato'
    case 'rabbit': return 'Conejo'
    case 'bird': return 'Ave'
    default: return species.charAt(0).toUpperCase() + species.slice(1)
  }
}

export const PRESCRIPTION_DETAIL_CSS = `
  .rx-page {
    background: var(--vp-bg);
    min-height: 100vh;
    padding: 24px 16px 60px;
    color: var(--vp-ink);
  }
  .rx-topbar {
    max-width: 780px;
    margin: 0 auto 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .rx-back-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 500;
    color: var(--vp-muted);
    text-decoration: none;
    transition: color var(--vp-t-fast);
  }
  .rx-back-link:hover { color: var(--vp-ink); }
  .rx-card {
    max-width: 780px;
    margin: 0 auto;
    background: var(--vp-white);
    border-radius: var(--vp-r-lg);
    border: var(--vp-border-width) solid var(--vp-border-md);
    box-shadow: var(--vp-shadow-sm);
    overflow: hidden;
  }
  .rx-header {
    padding: 40px 40px 24px;
    border-bottom: 2px solid var(--vp-brand-soft);
    background: var(--vp-brand-tint);
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    flex-wrap: wrap;
  }
  .rx-header-left { display: flex; align-items: center; gap: 16px; }
  .rx-header-icon {
    width: 48px;
    height: 48px;
    border-radius: var(--vp-r-sm);
    background: var(--vp-brand);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--vp-white);
    flex-shrink: 0;
  }
  .rx-header-title {
    font-family: var(--vp-font-display);
    font-size: 22px;
    font-weight: 700;
    color: var(--vp-ink);
    margin: 0;
    line-height: 1.2;
  }
  .rx-header-subtitle { font-size: 13.5px; font-weight: 500; color: var(--vp-ink); margin: 2px 0 0; }
  .rx-header-contact { font-size: 11.5px; color: var(--vp-muted); margin: 1px 0 0; }
  .rx-header-right { text-align: right; font-size: 12px; }
  .rx-code-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--vp-muted);
    margin: 0 0 2px;
  }
  .rx-code-value {
    font-family: monospace;
    font-size: 18px;
    font-weight: 700;
    color: var(--vp-brand-ink);
    margin: 0 0 8px;
  }
  .rx-meta-row { display: flex; justify-content: flex-end; gap: 6px; margin-top: 3px; }
  .rx-meta-key { color: var(--vp-muted); font-weight: 500; }
  .rx-meta-val { color: var(--vp-ink); font-weight: 600; }
  .rx-status-banner {
    padding: 10px 40px;
    background: var(--vp-white);
    border-bottom: var(--vp-border-width) solid var(--vp-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .rx-status-text { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--vp-muted); }
  .rx-body { padding: 32px 40px 40px; }
  .rx-patient-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    background: var(--vp-bg);
    border-radius: var(--vp-r-md);
    padding: 16px 20px;
    border: var(--vp-border-width) solid var(--vp-border);
    margin-bottom: 32px;
  }
  .rx-patient-label {
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--vp-muted);
    margin: 0 0 3px;
  }
  .rx-patient-value { font-size: 13.5px; font-weight: 700; color: var(--vp-ink); margin: 0; }
  .rx-section-title {
    font-family: var(--vp-font-display);
    font-size: 15px;
    font-weight: 700;
    color: var(--vp-ink);
    margin: 0 0 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: var(--vp-border-width) solid var(--vp-border);
    padding-bottom: 8px;
  }
  .rx-section-title svg { color: var(--vp-brand); }
  .rx-med-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 32px; }
  .rx-med-row {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 14px 16px;
    background: var(--vp-white);
    border: var(--vp-border-width) solid var(--vp-border);
    border-radius: var(--vp-r-sm);
  }
  .rx-med-index {
    width: 24px;
    height: 24px;
    border-radius: var(--vp-r-xs);
    background: var(--vp-brand-soft);
    color: var(--vp-brand-dark);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: monospace;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
    margin-top: 1px;
  }
  .rx-med-details { flex: 1; min-width: 0; }
  .rx-med-name { font-size: 14.5px; font-weight: 700; color: var(--vp-ink); margin: 0 0 6px; }
  .rx-badge-group { display: flex; flex-wrap: wrap; gap: 6px; }
  .rx-notes-card {
    background: var(--vp-white);
    border: var(--vp-border-width) solid var(--vp-border);
    border-left: 3px solid var(--vp-brand);
    border-radius: 0 var(--vp-r-sm) var(--vp-r-sm) 0;
    padding: 12px 16px;
    margin-bottom: 28px;
  }
  .rx-notes-text { font-size: 13.5px; line-height: 1.6; color: var(--vp-ink); white-space: pre-line; margin: 0; }
  .rx-footer {
    padding: 24px 40px 40px;
    border-top: var(--vp-border-width) dashed var(--vp-border-md);
    background: var(--vp-white);
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 24px;
    flex-wrap: wrap;
  }
  .rx-legal-info { font-size: 11px; color: var(--vp-muted); line-height: 1.5; max-width: 360px; }
  .rx-legal-info strong { color: var(--vp-ink); }
  .rx-signature-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    min-width: 200px;
    position: relative;
  }
  .rx-signature-img-wrap {
    height: 54px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    margin-bottom: -10px;
  }
  .rx-signature-img { max-height: 52px; max-width: 180px; object-fit: contain; mix-blend-mode: multiply; }
  .rx-signature-line { border-top: 1px solid var(--vp-ink); padding-top: 4px; width: 100%; margin-top: 0; }
  .rx-signature-name { font-size: 13px; font-weight: 600; color: var(--vp-ink); margin: 0; }
  .rx-signature-role { font-size: 11px; color: var(--vp-muted); margin: 1px 0 0; }
  @media print {
    body * { visibility: hidden; }
    .rx-card, .rx-card * { visibility: visible; }
    .rx-card {
      position: absolute; left: 0; top: 0; width: 100%;
      border: none !important; box-shadow: none !important; border-radius: 0 !important;
    }
    .rx-header { padding: 20px 20px 16px; border-bottom: 2px solid var(--vp-brand) !important; }
    .rx-body { padding: 20px; }
    .rx-footer { padding: 20px; }
    .no-print { display: none !important; }
    .rx-page { padding: 0; background: #fff; }
    .rx-topbar { display: none !important; }
  }
  @media (max-width: 640px) {
    .rx-header { padding: 24px 16px 16px; flex-direction: column; align-items: stretch; gap: 16px; }
    .rx-header-right { text-align: left; border-top: 1px solid var(--vp-brand-soft); padding-top: 12px; }
    .rx-body { padding: 16px; }
    .rx-status-banner { padding: 8px 16px; }
    .rx-footer { padding: 16px; flex-direction: column; align-items: flex-start; gap: 20px; }
    .rx-signature-container { align-self: stretch; text-align: center; }
  }
  @media (max-width: 600px) {
    .rx-patient-grid { grid-template-columns: repeat(2, 1fr); padding: 12px 14px; gap: 12px 10px; margin-bottom: 24px; }
  }
  @media (max-width: 400px) {
    .rx-patient-grid { grid-template-columns: 1fr; }
  }
`
