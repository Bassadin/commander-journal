import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import NumberStepper from './NumberStepper.vue'

function setup(modelValue: string | number, props = {}) {
    return mount(NumberStepper, {
        props: {
            modelValue,
            'onUpdate:modelValue': (value: string | number) =>
                wrapper.setProps({ modelValue: value }),
            ...props,
        },
    })
}
let wrapper: ReturnType<typeof setup>

it('increments and decrements within bounds', async () => {
    wrapper = setup(4, { min: 2, max: 5 })
    const [minus, plus] = wrapper.findAll('button')
    await plus.trigger('click')
    expect(wrapper.find('input').element.value).toBe('5')
    expect(plus.element.disabled).toBe(true)
    await minus.trigger('click')
    await minus.trigger('click')
    await minus.trigger('click')
    expect(wrapper.find('input').element.value).toBe('2')
    expect(minus.element.disabled).toBe(true)
})

it('starts from the minimum when empty', async () => {
    wrapper = setup('', { min: 0 })
    const [minus, plus] = wrapper.findAll('button')
    expect(minus.element.disabled).toBe(true)
    await plus.trigger('click')
    expect(wrapper.find('input').element.value).toBe('0')
})
