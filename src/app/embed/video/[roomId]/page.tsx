import React from 'react'
import VideoEmbedClient from './VideoEmbedClient'

export const dynamic = 'force-dynamic'

interface EmbedVideoPageProps {
  params: Promise<{ roomId: string }>
  searchParams: Promise<{
    role?: string
    userDisplayName?: string
    petName?: string
    jwt?: string
    compact?: string
  }>
}

export default async function EmbedVideoPage({
  params,
  searchParams,
}: EmbedVideoPageProps) {
  const { roomId } = await params
  const {
    role = 'owner',
    userDisplayName,
    petName,
    jwt,
    compact,
  } = await searchParams

  const parsedRole = role === 'vet' ? 'vet' : 'owner'
  const isCompact = compact === 'true' || compact === '1'

  return (
    <main className="h-screen w-screen bg-black overflow-hidden m-0 p-0">
      <VideoEmbedClient
        roomId={roomId}
        role={parsedRole}
        userDisplayName={userDisplayName}
        petName={petName}
        jwt={jwt}
        compact={isCompact}
      />
    </main>
  )
}
