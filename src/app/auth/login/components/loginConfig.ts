import { isSafeInternalPath } from '@/lib/security/url-safety'

export const ROLE_REDIRECTS: Record<string, string> = {
  superadmin:   '/admin',
  admin:        '/admin',
  veterinarian: '/vet/dashboard',
  vet_admin:    '/vet/dashboard',
  vet:          '/vet/dashboard',
  pet_owner:    '/owner/dashboard',
  owner:        '/owner/dashboard',
  tutor:        '/owner/dashboard',
}

const ROLE_LABEL: Record<string, string> = {
  superadmin:   'Superadmin',
  admin:        'Administrador',
  veterinarian: 'Veterinario',
  vet_admin:    'Veterinario',
  vet:          'Veterinario',
  pet_owner:    'Tutor',
  owner:        'Tutor',
  tutor:        'Tutor',
}

export function getRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Tutor'
  const normalized = role.toLowerCase().trim()
  if (['veterinarian', 'vet', 'vet_admin', 'doctor'].includes(normalized)) return 'Veterinario'
  if (['superadmin', 'admin', 'support'].includes(normalized)) return 'Superadmin'
  if (['pet_owner', 'owner', 'tutor', 'pet_tutor', 'client', 'user'].includes(normalized)) return 'Tutor'
  return ROLE_LABEL[normalized] ?? role
}

export function safeNext(next: string | null): string | null {
  if (isSafeInternalPath(next) && !next.startsWith('/auth')) return next
  return null
}

export const LOGIN_PAGE_CSS = `
  .vp-login-page {
    min-height: 100svh;
    display: flex; align-items: center; justify-content: center;
    padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
    background: var(--vp-bg);
  }
  .vp-login-card {
    width: 100%; max-width: 420px;
    background: var(--vp-white);
    border-radius: 20px;
    border: 0.5px solid var(--vp-border);
    box-shadow: var(--vp-shadow-sm);
    padding: 32px 28px;
  }
  .vp-login-brand { text-align: center; margin-bottom: 28px; }
  .vp-login-banner {
    font-family: var(--vp-font-body);
    font-size: 13px; border-radius: 10px;
    padding: 10px 14px; margin-bottom: 16px;
  }
  .vp-login-banner-success { background: var(--vp-success); color: var(--vp-success-fg); }
  .vp-login-banner-warn    { background: var(--vp-coral-soft); color: var(--vp-coral-dark); }
  .vp-login-chooser-label {
    font-family: var(--vp-font-body);
    font-size: 11px; font-weight: 700; color: var(--vp-muted);
    text-transform: uppercase; letter-spacing: .07em;
    margin: 0 0 10px;
  }
  .vp-login-accounts { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
  .vp-login-account-row {
    display: flex; align-items: center; gap: 12px;
    padding: 10px 12px;
    background: var(--vp-surface);
    border: 0.5px solid var(--vp-border);
    border-radius: 12px;
    cursor: pointer;
    text-align: left;
    font-family: var(--vp-font-body);
    transition: border-color .15s, box-shadow .15s;
    width: 100%;
  }
  .vp-login-account-row:hover {
    border-color: var(--vp-coral-mid);
    box-shadow: var(--vp-shadow-card-hover);
  }
  .vp-login-account-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .vp-login-account-name {
    font-size: 14px; font-weight: 600; color: var(--vp-ink);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .vp-login-account-email {
    font-size: 12px; color: var(--vp-muted);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .vp-login-account-role { font-size: 11px; color: var(--vp-coral); font-weight: 600; margin-top: 2px; }
  .vp-login-remove {
    display: inline-flex; align-items: center; justify-content: center;
    width: 26px; height: 26px; border-radius: 6px;
    background: transparent; border: none;
    color: var(--vp-hint); cursor: pointer;
    flex-shrink: 0;
    transition: background .15s, color .15s;
  }
  .vp-login-remove:hover { background: var(--vp-border); color: var(--vp-muted); }
  .vp-login-add-account {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    width: 100%; padding: 10px;
    background: transparent; border: 0.5px dashed var(--vp-border-md);
    border-radius: 12px; cursor: pointer;
    font-family: var(--vp-font-body);
    font-size: 13px; font-weight: 600; color: var(--vp-muted);
    transition: border-color .15s, color .15s;
    margin-bottom: 4px;
  }
  .vp-login-add-account:hover { border-color: var(--vp-coral); color: var(--vp-coral); }
  .vp-login-back {
    display: inline-flex; align-items: center; gap: 4px;
    background: none; border: none; padding: 0;
    font-family: var(--vp-font-body);
    font-size: 13px; font-weight: 600; color: var(--vp-muted);
    cursor: pointer; margin-bottom: 16px;
    transition: color .15s;
  }
  .vp-login-back:hover { color: var(--vp-ink); }
  .vp-login-selected-chip {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 12px;
    background: var(--vp-surface);
    border: 0.5px solid var(--vp-border);
    border-radius: 10px; margin-bottom: 16px;
  }
  .vp-login-selected-email {
    font-family: var(--vp-font-body);
    font-size: 14px; font-weight: 500; color: var(--vp-ink);
  }
  .vp-login-form { display: flex; flex-direction: column; gap: 14px; }
  .vp-login-field { display: flex; flex-direction: column; gap: 6px; }
  .vp-login-label { font-family: var(--vp-font-body); font-size: 12.5px; font-weight: 500; color: var(--vp-ink); }
  .vp-login-input {
    padding: 10px 14px;
    border-radius: 10px;
    border: 0.5px solid var(--vp-border-md);
    font-family: var(--vp-font-body);
    font-size: 15px; color: var(--vp-ink);
    background: var(--vp-white);
    outline: none;
    transition: border-color .15s, box-shadow .15s;
  }
  .vp-login-input::placeholder { color: var(--vp-hint); }
  .vp-login-input:focus { border-color: var(--vp-coral); box-shadow: var(--vp-shadow-focus); }
  .vp-login-error {
    font-family: var(--vp-font-body);
    font-size: 13px;
    padding: 10px 14px; border-radius: 10px;
    background: var(--vp-coral-soft); color: var(--vp-coral-dark);
  }
  .vp-login-submit {
    width: 100%; padding: 12px;
    background: var(--vp-coral); color: #fff;
    border: none; border-radius: 10px;
    font-family: var(--vp-font-body);
    font-size: 14px; font-weight: 600;
    cursor: pointer;
    transition: background .15s, transform .1s;
  }
  .vp-login-submit:hover { background: var(--vp-coral-dark); }
  .vp-login-submit:active { transform: scale(.98); }
  .vp-login-submit:disabled { opacity: .55; cursor: not-allowed; }
  .vp-login-footer { margin-top: 20px; display: flex; flex-direction: column; gap: 6px; text-align: center; }
  .vp-login-footer p { margin: 0; font-family: var(--vp-font-body); font-size: 12px; color: var(--vp-muted); }
  .vp-login-footer a { color: var(--vp-coral); font-weight: 600; text-decoration: none; }
  .vp-login-footer a:hover { text-decoration: underline; }
`
