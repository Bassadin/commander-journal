import { expect, it } from 'vitest'
import { formatGameDate, localIsoDate } from './dates'

it('formats local calendar dates without shifting the day', () => {
    expect(localIsoDate(new Date(2026, 0, 3, 23, 59))).toBe('2026-01-03')
    expect(formatGameDate('2026-01-03')).toBe('Jan 03, 2026')
})
