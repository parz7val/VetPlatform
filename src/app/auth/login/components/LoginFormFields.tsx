'use client'

import React from 'react'
import Link from 'next/link'
import { ChevronLeft, Eye, EyeOff } from 'lucide-react'
import Avatar from '@/components/shared/Avatar'
import type { SavedAccount } from '@/lib/accounts'

interface LoginFormFieldsProps {
  selectedAccount: SavedAccount | null
  showBackButton: boolean
  email: string
  emailParam: string
  password: string
  showPassword: boolean
  loading: boolean
  error: string
  failedAttempts: number
  passwordRef: React.RefObject<HTMLInputElement | null>
  onBack: () => void
  onEmailChange: (val: string) => void
  onPasswordChange: (val: string) => void
  onTogglePassword: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function LoginFormFields({
  selectedAccount,
  showBackButton,
  email,
  emailParam,
  password,
  showPassword,
  loading,
  error,
  failedAttempts,
  passwordRef,
  onBack,
  onEmailChange,
  onPasswordChange,
  onTogglePassword,
  onSubmit,
}: LoginFormFieldsProps) {
  const passwordInputId = selectedAccount ? 'password-select' : 'password'
  const effectiveEmail = selectedAccount ? selectedAccount.email : email.trim().toLowerCase()

  return (
    <>
      {showBackButton && (
        <button type="button" className="vp-login-back" onClick={onBack}>
          <ChevronLeft size={15} strokeWidth={2} />
          Todas las cuentas
        </button>
      )}

      {selectedAccount && (
        <div className="vp-login-selected-chip">
          <Avatar
            url={selectedAccount.avatar_url}
            name={
              selectedAccount.name && selectedAccount.name !== selectedAccount.email
                ? selectedAccount.name
                : selectedAccount.email
            }
            size={32}
            type="user"
            style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', fontWeight: 700 }}
          />
          <span className="vp-login-selected-email">{selectedAccount.email}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="vp-login-form">
        {!selectedAccount && (
          <div className="vp-login-field">
            <label htmlFor="email" className="vp-login-label">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => onEmailChange(e.target.value)}
              required
              autoComplete="email"
              className="vp-login-input"
              placeholder="tu@email.com"
              autoFocus={!emailParam}
            />
          </div>
        )}

        <div className="vp-login-field">
          <label htmlFor={passwordInputId} className="vp-login-label">Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input
              id={passwordInputId}
              ref={selectedAccount ? passwordRef : undefined}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => onPasswordChange(e.target.value)}
              required
              autoComplete="current-password"
              className="vp-login-input"
              placeholder="••••••••"
              style={{ width: '100%', paddingRight: '40px', boxSizing: 'border-box' }}
            />
            <button
              type="button"
              onClick={onTogglePassword}
              style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--vp-hint)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {error && (
          <div className="vp-login-error">
            {error}
            {error.toLowerCase().includes('confirm') && (
              <div style={{ marginTop: '8px' }}>
                <Link
                  href={`/auth/verify-email?email=${encodeURIComponent(effectiveEmail)}`}
                  style={{ color: 'var(--vp-coral)', fontWeight: 600, textDecoration: 'underline' }}
                >
                  Verificar correo ahora →
                </Link>
              </div>
            )}
          </div>
        )}

        {failedAttempts >= 3 && (
          <div className="vp-login-banner vp-login-banner-warn" style={{ margin: 0 }}>
            ¿Olvidaste tu contraseña?{' '}
            <Link
              href={`/auth/forgot-password?email=${encodeURIComponent(selectedAccount ? selectedAccount.email : email)}`}
              style={{ fontWeight: 'bold', textDecoration: 'underline', color: 'inherit' }}
            >
              Recupérala aquí
            </Link>
          </div>
        )}

        <button type="submit" disabled={loading} className="vp-login-submit">
          {loading ? 'Ingresando...' : selectedAccount ? 'Continuar' : 'Ingresar'}
        </button>
      </form>
    </>
  )
}
