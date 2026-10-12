const pages: Record<string, { title: string; description: string }> = {
    '/': {
        title: 'Overview',
        description:
            'Track Commander games, compare deck performance, and explore win rates and streaks with Commander Journal.',
    },
    '/games': {
        title: 'Game history',
        description:
            'Browse and filter your Commander game history, record results, and import or export your journal as CSV.',
    },
    '/decks': {
        title: 'Decks',
        description:
            'Organize Commander decks by color identity, commander, and bracket, with active and archived deck records.',
    },
}

export function pageMetadata(path: string, hash = '', siteUrl = import.meta.env.VITE_SITE_URL) {
    const page =
        path === '/' && hash === '#analytics'
            ? {
                  title: 'Analytics',
                  description:
                      'Explore Commander win rates adjusted for pod size, going-first comparisons, win streaks, and deck performance.',
              }
            : (pages[path] ?? pages['/']!)
    let canonical: string | undefined
    if (siteUrl) {
        try {
            const base = new URL(siteUrl)
            if (['https:', 'http:'].includes(base.protocol) && !base.username && !base.password)
                canonical = new URL(path, base.origin).href
        } catch {
            /* An unset or invalid public origin should not create misleading canonical URLs. */
        }
    }
    return { title: `${page.title} | Commander Journal`, description: page.description, canonical }
}
