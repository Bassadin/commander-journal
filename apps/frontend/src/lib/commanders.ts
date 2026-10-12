export function splitCommanders(value: string | null) {
    // Imported journals used single slashes; new entries use the conventional //.
    const parts = (value ?? '').split(/\s*\/{1,2}\s*/)
    return { first: parts[0]?.trim() ?? '', second: parts.slice(1).join(' // ').trim() }
}

export function commanderPage(name: string) {
    const front = name.split(' // ')[0]!.trim()
    const slug = front
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['’"]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    return slug ? `https://edhrec.com/commanders/${slug}` : null
}

export function resolveCardName(query: string, names: string[]) {
    const search = query.trim().toLocaleLowerCase()
    const exact = names.find((name) => name.toLocaleLowerCase() === search)
    if (exact) return exact
    // Only resolve unambiguous shorthand; leave Odric/Chainer/etc. for the picker.
    if (search === 'windgrace' && names.includes('Lord Windgrace')) return 'Lord Windgrace'
    const matching = names.filter((name) => name.split(',')[0]!.toLocaleLowerCase() === search)
    return matching.length === 1 ? matching[0]! : null
}
