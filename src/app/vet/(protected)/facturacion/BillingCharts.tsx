'use client'

import React from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'

import { formatCurrency } from '@/lib/utils/currency'

const PIE_COLORS = ['#3ba99c', '#f59e0b', '#10b981', '#6366f1', '#8b5cf6']

function fmtCurrency(n: number) {
  return formatCurrency(n)
}

export function BillingLineChart({ data }: { data: { month: string; ingresos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--vp-border)" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--vp-muted)' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--vp-muted)' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}€`} />
        <Tooltip
          contentStyle={{ borderRadius: 10, border: '1px solid var(--vp-border)', fontSize: 12, fontFamily: 'var(--vp-font-body)' }}
          formatter={(v: unknown) => [fmtCurrency(Number(v)), 'Ingresos']}
        />
        <Line type="monotone" dataKey="ingresos" stroke="#3ba99c" strokeWidth={2.5} dot={{ r: 4, fill: '#3ba99c' }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function BillingPieChart({ data }: { data: { name: string; value: number }[] }) {
  if (data.length === 0) {
    return (
      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-muted)', fontSize: 13 }}>
        Sin datos de servicios aún
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} cx="40%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
          {data.map((_, i) => (
            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Legend
          layout="vertical"
          align="right"
          verticalAlign="middle"
          iconType="circle"
          iconSize={8}
          formatter={(value: string) => (
            <span style={{ fontSize: 11, color: 'var(--vp-ink)' }}>{value}</span>
          )}
        />
        <Tooltip
          contentStyle={{ borderRadius: 10, border: '1px solid var(--vp-border)', fontSize: 12, fontFamily: 'var(--vp-font-body)' }}
          formatter={(v: unknown, name: unknown) => [Number(v) + ' citas', String(name)]}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
