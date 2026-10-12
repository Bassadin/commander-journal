export const colorOptions = [
    { value: 'W', label: 'White' },
    { value: 'U', label: 'Blue' },
    { value: 'B', label: 'Black' },
    { value: 'R', label: 'Red' },
    { value: 'G', label: 'Green' },
    { value: 'C', label: 'Colorless' },
]
const order = 'WUBRG'
// Guilds, Alara shards, and Tarkir clans use their established color names.
const names: Record<string, string> = {
    '': 'Colorless',
    W: 'White',
    U: 'Blue',
    B: 'Black',
    R: 'Red',
    G: 'Green',
    WU: 'Azorius',
    WB: 'Orzhov',
    WR: 'Boros',
    WG: 'Selesnya',
    UB: 'Dimir',
    UR: 'Izzet',
    UG: 'Simic',
    BR: 'Rakdos',
    BG: 'Golgari',
    RG: 'Gruul',
    WUG: 'Bant',
    WUB: 'Esper',
    UBR: 'Grixis',
    BRG: 'Jund',
    WRG: 'Naya',
    WBG: 'Abzan',
    WUR: 'Jeskai',
    UBG: 'Sultai',
    WBR: 'Mardu',
    URG: 'Temur',
    UBRG: 'Non-white',
    WBRG: 'Non-blue',
    WURG: 'Non-black',
    WUBG: 'Non-red',
    WUBR: 'Non-green',
    WUBRG: 'Five-color',
}

export function colorIdentity(colors: string[]) {
    if (!colors.length) return '?'
    return [...order].filter((color) => colors.includes(color)).join('')
}
export function colorName(colors: string[]) {
    if (!colors.length) return 'Colors not set'
    return names[colorIdentity(colors)]!
}
export function compareColors(a: string[], b: string[]) {
    const first = colorIdentity(a),
        second = colorIdentity(b)
    if (first === '?') return second === '?' ? 0 : 1
    if (second === '?') return -1
    const rank = (identity: string) =>
        [...order].reduce(
            (sum, color, index) => sum + (identity.includes(color) ? 2 ** (4 - index) : 0),
            0,
        )
    return first.length - second.length || rank(second) - rank(first)
}
export function matchesColor(colors: string[], filter: string) {
    if (filter === 'all') return true
    const identity = colorIdentity(colors)
    if (filter.startsWith('contains:')) return identity.includes(filter.slice(9))
    return filter.startsWith('identity:') && identity === filter.slice(9)
}
