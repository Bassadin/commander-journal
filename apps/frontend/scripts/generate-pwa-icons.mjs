// Renders the PWA and Apple touch icons in public/ from public/favicon.svg.
// The PNGs are committed, so this only needs to run after the favicon changes:
//   node scripts/generate-pwa-icons.mjs
// Requires rsvg-convert (librsvg) on the PATH.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const publicDir = join(import.meta.dirname, '..', 'public')
const favicon = readFileSync(join(publicDir, 'favicon.svg'), 'utf8')
const match = favicon.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/)
if (!match) throw new Error('public/favicon.svg has no viewBox')
const [, viewBox, content] = match
// The favicon tile color, which is also theme-color in index.html.
const background = '#0b2113'

/** Full-bleed square tile with the favicon scaled to `scale` of its width and centered. */
function paddedTile(scale) {
    const offset = (1 - scale) / 2
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">
  <rect width="1" height="1" fill="${background}"/>
  <svg x="${offset}" y="${offset}" width="${scale}" height="${scale}" viewBox="${viewBox}">${content}</svg>
</svg>`
}

const icons = [
    // "any" purpose icons keep the favicon's rounded tile and transparent corners.
    { file: 'pwa-192x192.png', size: 192, svg: favicon },
    { file: 'pwa-512x512.png', size: 512, svg: favicon },
    // Maskable icons may be cropped to a circle of 80% diameter, so the crown stays
    // well inside it. The background fills the whole square.
    { file: 'maskable-icon-512x512.png', size: 512, svg: paddedTile(0.7) },
    // iOS draws touch icons on black and rounds the corners itself, so fill the square.
    { file: 'apple-touch-icon-180x180.png', size: 180, svg: paddedTile(0.85) },
]

for (const { file, size, svg } of icons) {
    execFileSync(
        'rsvg-convert',
        ['--width', String(size), '--height', String(size), '--output', join(publicDir, file)],
        { input: svg },
    )
    console.log(`public/${file}`)
}
