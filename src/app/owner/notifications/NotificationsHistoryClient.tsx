'use client'

import React from 'react'
import NotificationsHistoryView from '@/components/shared/NotificationsHistoryView'

type Props = {
  profileId: string
}

export default function NotificationsHistoryClient({ profileId }: Props) {
  return <NotificationsHistoryView profileId={profileId} />
}
