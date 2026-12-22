'use client'

import React from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import Avatar from '@/components/shared/Avatar'
import NotificationsBell from '@/components/shared/NotificationsBell'

interface VetMobileHeaderProps {
  userName: string
  avatarUrl?: string | null
  vetId?: string | null
  isTester?: boolean
  onOpenDrawer: () => void
}

export default function VetMobileHeader({
  userName,
  avatarUrl,
  vetId,
  isTester = false,
  onOpenDrawer,
}: VetMobileHeaderProps) {
  return (
    <header className="vp-mob-header">
      <div className="vp-mob-header-inner">
        <div className="flex items-center gap-2.5">
          <VetPlatformLogo size="sm" align="left" />
          {isTester && (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-200">
              🧪 Tester
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {vetId && (
            <NotificationsBell
              profileId={vetId}
              historyHref="/vet/notifications"
              align="right"
              buttonClassName="!h-9 !w-9"
            />
          )}
          <Link href="/vet/profile" className="no-underline">
            <Avatar url={avatarUrl} name={userName} size={32} type="user" />
          </Link>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="vp-mob-menu-btn"
            aria-label="Abrir menú"
          >
            <Menu size={18} strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  )
}
