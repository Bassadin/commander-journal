export type DatePreset = 'all' | 'week' | 'month' | 'year'

export function dateRange(preset: DatePreset, now = new Date()) {
    if (preset === 'all') return { from: '', to: '' }
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const start = new Date(end)
    if (preset === 'week') start.setDate(start.getDate() - 6)
    if (preset === 'month') start.setDate(start.getDate() - 29)
    if (preset === 'year') start.setMonth(0, 1)
    const format = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return { from: format(start), to: format(end) }
}
