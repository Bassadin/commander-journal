/**
 * Stylelint keeps styles on the design tokens in src/styles/tokens.css.
 * See docs/design-system.md for the rules and how to add a token.
 *
 * @type {import('stylelint').Config}
 */
export default {
    extends: ['stylelint-config-standard', 'stylelint-config-recommended-vue'],
    ignoreFiles: ['coverage/**', 'dist/**', 'playwright-report/**', 'test-results/**'],
    rules: {
        // Blank lines and other layout are Prettier's job.
        'rule-empty-line-before': null,
        'at-rule-empty-line-before': null,
        'comment-empty-line-before': null,
        // Keep the number notation shadcn-vue generates, e.g. oklch(0.31 0.065 155 / 0.2).
        'alpha-value-notation': 'number',
        'hue-degree-notation': 'number',
        'lightness-notation': 'number',
        'media-feature-range-notation': 'prefix',
        // Tailwind resolves package imports such as @import 'tailwindcss'.
        'import-notation': 'string',
        // Font family names in the font tokens keep their usual casing.
        'value-keyword-case': ['lower', { ignoreProperties: ['/^--font-/'] }],
        // Flags unrelated components that share an element selector (e.g. ".deck-info strong"
        // after ".metric-grid ... > strong"); reordering them would only add risk.
        'no-descending-specificity': null,

        // Tailwind CSS v4 directives.
        'at-rule-no-unknown': [
            true,
            {
                ignoreAtRules: [
                    'theme',
                    'custom-variant',
                    'variant',
                    'utility',
                    'apply',
                    'source',
                    'plugin',
                    'config',
                    'reference',
                ],
            },
        ],

        // Off-token values. Raw colors may only appear in tokens.css (see the override below).
        'color-no-hex': true,
        'color-named': 'never',
        'function-disallowed-list': [
            ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color'],
            { message: 'Use a color token from src/styles/tokens.css instead of a raw color.' },
        ],
        'declaration-property-value-allowed-list': [
            {
                'font-family': ['inherit', '/^var\\(--font-[a-z-]+\\)$/'],
                'box-shadow': ['none', '/^var\\(--shadow-[a-z-]+\\)$/'],
                'z-index': ['auto', '/^var\\(--z-[a-z-]+\\)$/'],
            },
            {
                message: (property) =>
                    `Use a token from src/styles/tokens.css for "${property}" (font-family: var(--font-*), box-shadow: var(--shadow-*), z-index: var(--z-*)).`,
            },
        ],
    },
    overrides: [
        {
            files: ['src/styles/tokens.css'],
            rules: {
                'color-no-hex': null,
                'color-named': null,
                'function-disallowed-list': null,
                'declaration-property-value-allowed-list': null,
            },
        },
    ],
}
