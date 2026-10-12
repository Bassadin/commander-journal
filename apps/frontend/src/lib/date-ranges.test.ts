import { expect, it } from 'vitest'
import { dateRange } from './date-ranges'

it('uses inclusive local dates and handles month and year boundaries', () => {
    const now = new Date(2026, 0, 3, 0, 15)
    expect(dateRange('week', now)).toEqual({ from: '2025-12-28', to: '2026-01-03' })
    expect(dateRange('month', now)).toEqual({ from: '2025-12-05', to: '2026-01-03' })
    expect(dateRange('year', now)).toEqual({ from: '2026-01-01', to: '2026-01-03' })
    expect(dateRange('all', now)).toEqual({ from: '', to: '' })
    expect(dateRange('week', new Date(2024, 2, 2))).toEqual({
        from: '2024-02-25',
        to: '2024-03-02',
    })
})
