import { describe, it, expect } from 'vitest'
import { calculateDashboardBilling } from '../dashboard-queries'

describe('Dashboard Queries Service — Pure Analytics Tests', () => {
  it('calculates monthly billing and percentage change correctly', () => {
    const fixedNow = new Date('2026-08-15T12:00:00Z')
    const paidInvoices = [
      { total: 50000, created_at: '2026-08-10T10:00:00Z' },
      { total: 30000, created_at: '2026-08-12T15:00:00Z' },
      { total: 40000, created_at: '2026-07-20T10:00:00Z' }, // Previous month
    ]

    const billing = calculateDashboardBilling(paidInvoices, fixedNow)

    expect(billing.percentChange).toBe(100) // (80000 - 40000) / 40000 * 100 = 100%
    expect(billing.sparklineData).toHaveLength(12)
    expect(billing.sparklineData[11]).toBe(80000) // Current month (August)
    expect(billing.sparklineData[10]).toBe(40000) // Previous month (July)
  })

  it('handles empty paid invoices gracefully', () => {
    const fixedNow = new Date('2026-08-15T12:00:00Z')
    const billing = calculateDashboardBilling([], fixedNow)

    expect(billing.percentChange).toBe(0)
    expect(billing.sparklineData).toHaveLength(12)
    expect(billing.sparklineData.every((val) => val === 0)).toBe(true)
  })

  it('classifies month-boundary invoices using Europe/Madrid clinic time rather than UTC', () => {
    // 2026-09-30T22:30:00Z is 2026-10-01 00:30 in Europe/Madrid (CEST, UTC+2)
    const madridOctFirst = new Date('2026-09-30T22:30:00Z')
    const paidInvoices = [
      { total: 10000, created_at: '2026-09-30T22:15:00Z' }, // Oct 1 00:15 Madrid -> current month (Oct)
      { total: 5000, created_at: '2026-09-15T12:00:00Z' },  // Sept 15 Madrid -> previous month (Sept)
    ]

    const billing = calculateDashboardBilling(paidInvoices, madridOctFirst)

    expect(billing.sparklineData[11]).toBe(10000)
    expect(billing.sparklineData[10]).toBe(5000)
    expect(billing.percentChange).toBe(100)
  })
})
