import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GameInsights from './GameInsights.vue'

it('shows the two win rates with sample sizes and an observed difference', async () => {
    const wrapper = mount(GameInsights, {
        props: {
            turnOrder: {
                wentFirst: { games: 4, wins: 3, winRate: 75 },
                didNotGoFirst: { games: 5, wins: 4, winRate: 80 },
                advantagePoints: -5,
                adjusted: {
                    wentFirstWinRate: 75,
                    didNotGoFirstWinRate: 80,
                    advantagePoints: -5,
                    wentFirstGames: 4,
                    didNotGoFirstGames: 5,
                    playerCounts: [4],
                },
            },
            streaks: { current: 2, best: 3 },
        },
    })
    expect(wrapper.text()).toContain('4 games in shared pod sizes')
    await wrapper.findAll('.comparison-mode button')[1]!.trigger('click')
    expect(wrapper.get('.turn-order-card').text()).toContain('75%')
    expect(wrapper.get('.turn-order-card').text()).toContain('80%')
    expect(wrapper.text()).toContain('3 wins · 4 games')
    expect(wrapper.text()).toContain('4 wins · 5 games')
    expect(wrapper.text()).toContain('-5 percentage points when going first')
    const streaks = wrapper.findAll('.streak-card .insight-metrics strong')
    expect(streaks.map((streak) => streak.text())).toEqual(['2', '3'])
    await wrapper.setProps({ turnOrder: { ...wrapper.props('turnOrder'), advantagePoints: 10 } })
    expect(wrapper.text()).toContain('+10 percentage points when going first')
    await wrapper.setProps({ turnOrder: { ...wrapper.props('turnOrder'), advantagePoints: 0 } })
    expect(wrapper.text()).toContain('No observed difference in win rate')
})

it('distinguishes missing samples from losses and handles single wins', async () => {
    const wrapper = mount(GameInsights, {
        props: {
            turnOrder: {
                wentFirst: { games: 0, wins: 0, winRate: null },
                didNotGoFirst: { games: 1, wins: 0, winRate: 0 },
                advantagePoints: null,
                adjusted: {
                    wentFirstWinRate: null,
                    didNotGoFirstWinRate: null,
                    advantagePoints: null,
                    wentFirstGames: 0,
                    didNotGoFirstGames: 0,
                    playerCounts: [],
                },
            },
            streaks: { current: 0, best: 0 },
        },
    })
    expect(wrapper.text()).toContain('same pod size to compare')
    await wrapper.findAll('.comparison-mode button')[1]!.trigger('click')
    expect(wrapper.findAll('.turn-order-card strong').map((value) => value.text())).toEqual([
        '—',
        '0%',
    ])
    expect(wrapper.text()).toContain('0 wins · 1 game')
    expect(wrapper.text()).toContain('Record games in both groups to compare')
    const single = mount(GameInsights, {
        props: {
            turnOrder: {
                wentFirst: { games: 1, wins: 1, winRate: 100 },
                didNotGoFirst: { games: 1, wins: 1, winRate: 100 },
                advantagePoints: 0,
                adjusted: {
                    wentFirstWinRate: 100,
                    didNotGoFirstWinRate: 100,
                    advantagePoints: 0,
                    wentFirstGames: 1,
                    didNotGoFirstGames: 1,
                    playerCounts: [4],
                },
            },
            streaks: { current: 1, best: 1 },
        },
    })
    await single.findAll('.comparison-mode button')[1]!.trigger('click')
    expect(single.text()).toContain('1 win · 1 game')
    expect(single.text()).toContain('win in a row')
})
