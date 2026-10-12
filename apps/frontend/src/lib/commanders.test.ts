import { expect, it } from 'vitest'
import { commanderPage, resolveCardName, splitCommanders } from './commanders'

it('preserves single commanders and splits imported or canonical partner names', () => {
    expect(splitCommanders(null)).toEqual({ first: '', second: '' })
    expect(splitCommanders('Lord Windgrace')).toEqual({ first: 'Lord Windgrace', second: '' })
    expect(splitCommanders(' Pako / Haldan ')).toEqual({ first: 'Pako', second: 'Haldan' })
    expect(splitCommanders('Ishai, Ojutai Dragonspeaker // Reyhan, Last of the Abzan').second).toBe(
        'Reyhan, Last of the Abzan',
    )
})

it('uses commander URLs with punctuation removed and double-faced front names', () => {
    expect(commanderPage('Lord Windgrace')).toBe('https://edhrec.com/commanders/lord-windgrace')
    expect(commanderPage('K’rrik, Son of Yawgmoth')).toBe(
        'https://edhrec.com/commanders/krrik-son-of-yawgmoth',
    )
    expect(commanderPage('Esika, God of the Tree // The Prismatic Bridge')).toBe(
        'https://edhrec.com/commanders/esika-god-of-the-tree',
    )
    expect(commanderPage('')).toBeNull()
})

it('resolves only exact or unambiguous imported names', () => {
    expect(resolveCardName(' windgrace ', ['Soul of Windgrace', 'Lord Windgrace'])).toBe(
        'Lord Windgrace',
    )
    expect(resolveCardName('Muzzio', ['Muzzio, Visionary Architect'])).toBe(
        'Muzzio, Visionary Architect',
    )
    expect(
        resolveCardName('Chainer', ['Chainer, Dementia Master', 'Chainer, Nightmare Adept']),
    ).toBeNull()
    expect(resolveCardName('lord windgrace', ['Lord Windgrace'])).toBe('Lord Windgrace')
    expect(resolveCardName('unknown', [])).toBeNull()
})
