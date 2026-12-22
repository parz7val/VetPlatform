'use client'

import React from 'react'
import LiveLocationToggle from '@/components/vet/LiveLocationToggle'
import { useVetTracking } from '@/hooks/useVetTracking'

export default function TestE2ELocationClient() {
  const { isActive, isTracking, error, isDegraded, setIsActive } = useVetTracking()

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50 p-4">
      <div className="w-[300px] bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-sm font-bold text-slate-800 mb-4">Test LiveLocationToggle</h1>
        <LiveLocationToggle 
          isActive={isActive} 
          isTracking={isTracking} 
          error={error} 
          isDegraded={isDegraded} 
          setIsActive={setIsActive} 
        />
      </div>
    </div>
  )
}
