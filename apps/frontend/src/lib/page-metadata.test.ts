import { expect, it } from 'vitest'
import { pageMetadata } from './page-metadata'

it('provides unique page metadata and canonical URLs without query or hash state', () => {
    expect(pageMetadata('/games', '', 'https://journal.example').canonical).toBe(
        'https://journal.example/games',
    )
    expect(pageMetadata('/', '#analytics', 'https://journal.example').title).toBe(
        'Analytics | Commander Journal',
    )
    expect(pageMetadata('/', '#analytics', 'https://journal.example').canonical).toBe(
        'https://journal.example/',
    )
    expect(pageMetadata('/decks').title).toBe('Decks | Commander Journal')
    expect(pageMetadata('/unknown').title).toBe('Overview | Commander Journal')
    for (const origin of [
        '',
        'invalid',
        'javascript:alert(1)',
        'https://user:password@journal.example',
    ])
        expect(pageMetadata('/', '', origin).canonical).toBeUndefined()
})
