'use client'

import React from 'react'
import NotificationsBell from '@/components/shared/NotificationsBell'

export default function DirectorioNotificationsBell({ profileId }: { profileId?: string }) {
  return (
    <NotificationsBell
      profileId={profileId}
      historyHref="/owner/notifications"
      showAccessRequests={true}
      align="right"
    />
  )
}
