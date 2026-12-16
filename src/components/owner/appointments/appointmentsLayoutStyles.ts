export function formatTimeRange(timeStr: string, duration?: number | null) {
  const [hStr, mStr] = timeStr.split(':')
  const h = parseInt(hStr || '0', 10)
  const m = parseInt(mStr || '0', 10)

  const startMins = h * 60 + m
  const durationMins = duration ?? 30
  const endMins = startMins + durationMins

  const endH = Math.floor(endMins / 60) % 24
  const endM = endMins % 60

  const pad = (num: number) => String(num).padStart(2, '0')
  return `${pad(h)}:${pad(m)} a ${pad(endH)}:${pad(endM)}`
}

export const APPOINTMENTS_LAYOUT_CSS = `
  .appt-tabs {
    display: flex;
    gap: 4px;
    background: var(--vp-bg);
    border: 1px solid var(--vp-border);
    border-radius: 10px;
    padding: 3px;
    margin-bottom: 20px;
    max-width: 360px;
  }
  .appt-tab-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 7px;
    border: none;
    cursor: pointer;
    font-size: 12.5px;
    font-weight: 500;
    transition: all 0.2s ease;
    background: transparent;
    color: var(--vp-muted);
  }
  .appt-tab-btn.active {
    background: var(--vp-white);
    color: var(--vp-coral);
    font-weight: 600;
    box-shadow: 0 2px 6px rgba(0,0,0,0.06);
  }
  .appt-tab-btn:not(.active):hover { color: var(--vp-ink); }
  .appt-past-timeline { width: 100%; display: flex; flex-direction: column; gap: 20px; }
  .qs-info-box {
    display: flex;
    align-items: center;
    gap: 16px;
    background: var(--vp-white);
    border: 1px solid var(--vp-coral-mid);
    border-radius: 12px;
    padding: 16px 20px;
    margin-bottom: 24px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.02);
  }
  .qs-info-icon {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid var(--vp-coral);
    color: var(--vp-coral);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 14px;
    flex-shrink: 0;
  }
  .qs-info-text { font-size: 13px; color: #374151; line-height: 1.4; text-align: left; }
  .qs-filters-container { display: flex; gap: 16px; margin-bottom: 24px; width: 100%; }
  @media (max-width: 640px) {
    .qs-filters-container { flex-direction: column; gap: 12px; }
  }
  .qs-filter-group { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .qs-filter-label {
    font-size: 12px;
    font-weight: 700;
    color: var(--vp-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    text-align: left;
  }
  .qs-filter-select {
    padding: 12px 16px;
    border-radius: 12px;
    border: 1px solid var(--vp-border);
    background: var(--vp-white);
    font-size: 14px;
    font-weight: 500;
    color: var(--vp-ink);
    outline: none;
    cursor: pointer;
    transition: all 0.2s ease;
    width: 100%;
    box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23ff6b6b' stroke-width='2.5'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19.5 8.25l-7.5 7.5-7.5-7.5'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 16px center;
    background-size: 14px;
    padding-right: 44px;
  }
  .qs-filter-select:hover { border-color: var(--vp-coral-mid); background-color: #fafafa; }
  .qs-filter-select:focus { border-color: var(--vp-coral); box-shadow: 0 0 0 4px var(--vp-coral-soft); }
  .qs-card {
    position: relative;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.02);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    width: 100%;
    text-align: left;
  }
  .qs-card-header {
    padding: 20px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    background: transparent;
    width: 100%;
    box-sizing: border-box;
    flex-wrap: wrap;
  }
  .qs-card-header-left { display: flex; align-items: flex-start; gap: 16px; flex: 1; min-width: 0; }
  .qs-hospital-icon {
    color: var(--vp-coral);
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    padding: 0;
    border-radius: 0;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .qs-date-text { font-size: 15px; font-weight: 600; color: #1f2937; }
  .qs-modality-text { font-size: 13px; color: #6b7280; margin-top: 4px; }
  .qs-status-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 8px;
    text-transform: uppercase;
    white-space: nowrap;
    flex-shrink: 0;
  }
  @media (max-width: 640px) {
    .qs-card-header { flex-direction: column; align-items: flex-start; gap: 12px; }
    .qs-status-badge { margin-left: 40px; }
  }
  .qs-card-divider {
    border-top: 1px solid #f3f4f6;
    margin: 0;
    border-bottom: none;
    border-left: none;
    border-right: none;
  }
  .qs-card-details { padding: 20px; display: flex; flex-direction: column; gap: 6px; }
  .qs-specialty {
    font-size: 15.5px;
    font-weight: 700;
    color: var(--vp-coral);
    font-family: var(--vp-font-display);
  }
  .qs-clinic-name { font-size: 15px; font-weight: 700; color: #111827; font-family: var(--vp-font-display); }
  .qs-doctor-name { font-size: 14px; color: #4b5563; }
  .qs-pet-name { font-size: 13.5px; color: #6b7280; margin-top: 2px; }
  .qs-card-footer {
    padding: 14px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: transparent;
    border: none;
    border-top: 1px solid #e5e7eb;
    width: 100%;
    box-sizing: border-box;
    cursor: pointer;
    transition: background-color 0.15s;
    text-align: left;
    font-family: inherit;
  }
  .qs-card-footer:hover { background-color: #fafafa; }
  .qs-footer-text { font-size: 14px; font-weight: 600; color: #1f2937; }
  .qs-footer-arrow {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--vp-coral);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ffffff;
    transition: background-color 0.15s;
  }
  .qs-card-footer:hover .qs-footer-arrow { background-color: var(--vp-coral-dark); }
  .qs-danger-text { color: #b91c1c; }
  .qs-action-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--vp-coral);
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 12px 24px;
    border-radius: 9999px;
    text-decoration: none;
    align-self: center;
    margin: 12px 0 8px;
    transition: background-color 0.15s;
    border: none;
    cursor: pointer;
  }
  .qs-action-button:hover { background-color: var(--vp-coral-dark); }
  .qs-empty-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 16px;
    padding: 40px 24px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 500px;
    margin: 20px auto;
    box-shadow: 0 4px 16px rgba(0,0,0,0.04);
    width: 100%;
    box-sizing: border-box;
  }
  .qs-empty-icon-wrapper {
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: var(--vp-coral-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 20px;
  }
  .qs-empty-title { font-size: 17px; font-weight: 700; color: #111827; margin: 0 0 10px; font-family: var(--vp-font-display); }
  .qs-empty-desc { font-size: 13.5px; color: #4b5563; line-height: 1.5; margin: 0 0 24px; max-width: 380px; }
  .qs-empty-btn {
    background: var(--vp-coral);
    color: #ffffff;
    font-size: 14px;
    font-weight: 600;
    padding: 10px 28px;
    border-radius: 9999px;
    border: none;
    cursor: pointer;
    transition: background-color 0.15s;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .qs-empty-btn:hover { background-color: var(--vp-coral-dark); }
`
