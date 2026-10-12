import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MonthlyActivityChart from './MonthlyActivityChart.vue'

const months = [
    { month: '2026-08', games: 19, wins: 7, winRate: 36.8 },
    { month: '2026-09', games: 0, wins: 0, winRate: 0 },
]

it('shows games, wins and win rate on hover and keyboard focus', async () => {
    const wrapper = mount(MonthlyActivityChart, { props: { months } })
    const groups = wrapper.findAll('.bar-group')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    await groups[0]!.trigger('mouseenter')
    expect(wrapper.get('[role="tooltip"]').text()).toContain('19 games · 7 wins')
    expect(wrapper.get('[role="tooltip"]').text()).toContain('36.8% win rate')
    expect(groups[0]!.attributes('aria-describedby')).toBe('month-tooltip-2026-08')
    await groups[0]!.trigger('mouseleave')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    await groups[1]!.trigger('focus')
    expect(wrapper.get('[role="tooltip"]').text()).toContain('0 games · 0 wins')
    await groups[1]!.trigger('blur')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    await groups[0]!.trigger('click')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(true)
    await groups[0]!.trigger('click')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    await groups[0]!.trigger('focus')
    await groups[0]!.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
})

it('uses a labeled integer axis matching the bar scale, including empty data', async () => {
    const wrapper = mount(MonthlyActivityChart, { props: { months } })
    expect(wrapper.findAll('.y-axis span').map((t) => t.text())).toEqual([
        '20',
        '15',
        '10',
        '5',
        '0',
    ])
    expect(wrapper.get('.bar-games').attributes('style')).toContain('height: 95%')
    expect(wrapper.get('.bar-wins').attributes('style')).toContain('height: 35%')
    await wrapper.setProps({ months: [] })
    expect(wrapper.findAll('.y-axis span').map((t) => t.text())).toEqual(['4', '3', '2', '1', '0'])
})
