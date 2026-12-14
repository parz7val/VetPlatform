import React from 'react'

export function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span
      className="ml-auto inline-flex items-center justify-center shrink-0 font-bold"
      style={{
        minWidth: 18,
        height: 18,
        padding: '0 6px',
        borderRadius: 9,
        background: '#f59e0b',
        color: '#fff',
        fontFamily: 'var(--vp-font-body)',
        fontSize: 11,
      }}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function BottomNavBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span
      className="absolute inline-flex items-center justify-center font-bold"
      style={{
        top: 4,
        right: '50%',
        transform: 'translateX(14px)',
        minWidth: 16,
        height: 16,
        padding: '0 5px',
        borderRadius: 8,
        background: '#f59e0b',
        color: '#fff',
        fontFamily: 'var(--vp-font-body)',
        fontSize: 10,
      }}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}
