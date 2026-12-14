import React from 'react'

interface InfoCardProps {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}

export default function InfoCard({ icon, title, children }: InfoCardProps) {
  return (
    <div className="bg-[#f8f9fc] rounded-xl p-6 border border-[#f1f3f9] h-fit">
      <div className="flex flex-col items-center text-center">
        <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-gray-100 flex items-center justify-center text-indigo-900 mb-4">
          {icon}
        </div>
        <h3 className="font-semibold text-[var(--vp-ink)] mb-3">{title}</h3>
        <div className="text-[13px] text-gray-500 leading-relaxed">
          {children}
        </div>
      </div>
    </div>
  )
}
