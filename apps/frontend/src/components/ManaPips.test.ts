import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ManaPips from './ManaPips.vue'

it('labels color identity accessibly and renders colorless and empty identities', () => {
    const colors = mount(ManaPips, { props: { colors: ['W', 'U', 'B', 'R', 'G', 'C'] } })
    expect(colors.attributes('aria-label')).toBe('White, Blue, Black, Red, Green, Colorless')
    expect(colors.findAll('.mana-pip')).toHaveLength(6)
    expect(colors.get('.mana-c').text()).toBe('C')
    const empty = mount(ManaPips, { props: { colors: [] } })
    expect(empty.findAll('.mana-pip')).toHaveLength(0)
    colors.unmount()
    empty.unmount()
})
