'use client'

import React from 'react'
import type { VetProfileClientProps } from './types'
import VetColleagueProfileView from './components/VetColleagueProfileView'
import VetOwnerProfileView from './components/VetOwnerProfileView'

export type { VetProfileClientProps }

export default function VetProfileClient(props: VetProfileClientProps) {
  if (props.viewerRole === 'veterinarian') {
    return (
      <VetColleagueProfileView
        vet={props.vet}
        services={props.services}
        initialIsColleague={props.initialIsColleague}
        petsAttended={props.petsAttended}
        schedules={props.schedules}
      />
    )
  }

  return (
    <VetOwnerProfileView
      vet={props.vet}
      services={props.services}
      initialIsPrimary={props.initialIsPrimary}
      ownerProfileId={props.ownerProfileId}
    />
  )
}
