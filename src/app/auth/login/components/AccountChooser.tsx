'use client'

import React from 'react'
import { X, Plus } from 'lucide-react'
import Avatar from '@/components/shared/Avatar'
import type { SavedAccount } from '@/lib/accounts'
import { getRoleLabel } from './loginConfig'

interface AccountChooserProps {
  accounts: SavedAccount[]
  onSelect: (account: SavedAccount) => void
  onRemove: (email: string, e: React.MouseEvent) => void
  onAddAnother: () => void
}

export function AccountChooser({ accounts, onSelect, onRemove, onAddAnother }: AccountChooserProps) {
  return (
    <>
      <p className="vp-login-chooser-label">Elige una cuenta</p>
      <div className="vp-login-accounts">
        {accounts.map(acc => (
          <div
            key={acc.email}
            role="button"
            tabIndex={0}
            className="vp-login-account-row"
            onClick={() => onSelect(acc)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect(acc)
              }
            }}
          >
            <Avatar
              url={acc.avatar_url}
              name={acc.name && acc.name !== acc.email ? acc.name : acc.email}
              size={40}
              type="user"
              style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', fontWeight: 700 }}
            />
            <span className="vp-login-account-info">
              <span className="vp-login-account-name">
                {acc.name && acc.name !== acc.email ? acc.name : acc.email}
              </span>
              {acc.name && acc.name !== acc.email && (
                <span className="vp-login-account-email">{acc.email}</span>
              )}
              <span className="vp-login-account-role">{getRoleLabel(acc.role)}</span>
            </span>
            <button
              type="button"
              className="vp-login-remove"
              aria-label={`Olvidar cuenta ${acc.email}`}
              onClick={e => onRemove(acc.email, e)}
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>
        ))}
      </div>

      <button type="button" className="vp-login-add-account" onClick={onAddAnother}>
        <Plus size={15} strokeWidth={2} />
        Agregar otra cuenta
      </button>
    </>
  )
}
