import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PodSizeReport from './PodSizeReport.vue'
import { dashboard } from '@/test-fixtures'

it('shows actual win rate, the equal-chance baseline and a ratio with a pod-size breakdown', () => {
    const wrapper = mount(PodSizeReport, { props: { performance: dashboard.podSize } })
    expect(wrapper.text()).toContain('33.3%')
    expect(wrapper.text()).toContain('25%')
    expect(wrapper.text()).toContain('1.33×')
    expect(wrapper.get('tbody tr').text()).toContain('4')
    expect(wrapper.get('summary').text()).toContain('Win rates by pod size')
})

it('shows unavailable values for an empty journal', () => {
    const wrapper = mount(PodSizeReport, {
        props: {
            performance: {
                overall: {
                    games: 0,
                    wins: 0,
                    winRate: null,
                    baselineWinRate: null,
                    performanceRatio: null,
                },
                byPlayerCount: [],
            },
        },
    })
    expect(wrapper.findAll('.pod-metrics strong').map((value) => value.text())).toEqual([
        '—',
        '—',
        '—',
    ])
    expect(wrapper.find('details').exists()).toBe(false)
})
