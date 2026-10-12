import { expect, it } from 'vitest'
import { colorIdentity, colorName, compareColors, matchesColor } from './colors'

it('uses order-independent guild, shard and clan names, with descriptive four-color names', () => {
    expect(colorIdentity(['B', 'W', 'W', 'C'])).toBe('WB')
    expect(colorName(['B', 'W'])).toBe('Orzhov')
    expect(colorName(['G', 'R', 'B'])).toBe('Jund')
    expect(colorName(['U', 'R', 'W'])).toBe('Jeskai')
    expect(colorName(['G', 'B', 'R', 'U'])).toBe('Non-white')
    expect(colorName(['G', 'R', 'B', 'U', 'W'])).toBe('Five-color')
    expect(colorName(['C'])).toBe('Colorless')
    expect(colorName([])).toBe('Colors not set')
    for (let mask = 0; mask < 32; mask++)
        expect(colorName([...'WUBRG'].filter((_, index) => mask & (2 ** index)))).toBeTruthy()
})

it('filters by contained color or exact identity and sorts by color count then WUBRG', () => {
    expect(matchesColor(['W', 'B'], 'all')).toBe(true)
    expect(matchesColor(['W', 'B'], 'contains:B')).toBe(true)
    expect(matchesColor(['W', 'B'], 'contains:U')).toBe(false)
    expect(matchesColor(['B', 'W'], 'identity:WB')).toBe(true)
    expect(matchesColor(['B', 'W', 'G'], 'identity:WB')).toBe(false)
    expect(matchesColor(['C'], 'identity:')).toBe(true)
    expect(matchesColor([], 'identity:')).toBe(false)
    expect(matchesColor([], 'identity:?')).toBe(true)
    expect(matchesColor(['B'], 'invalid')).toBe(false)
    const sorted = [
        ['B', 'W'],
        ['G'],
        [],
        ['U'],
        ['W'],
        ['G', 'B'],
        ['U', 'W'],
        ['B', 'R', 'G'],
    ].sort(compareColors)
    expect(sorted.map(colorIdentity)).toEqual(['W', 'U', 'G', 'WU', 'WB', 'BG', 'BRG', '?'])
    expect(compareColors([], [])).toBe(0)
    expect(compareColors(['C'], ['W'])).toBeLessThan(0)
})
