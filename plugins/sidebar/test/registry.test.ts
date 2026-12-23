import { describe, expect, test } from 'bun:test'
import { createRegistry } from '../registry'
import { toggled } from '../visibility'

const button = (id: string, order?: number) => ({
    id,
    icon: 'QuestsIcon',
    label: id,
    order,
    onPress: () => {},
})

describe('createRegistry', () => {
    test('lista os botões pela ordem e depois pela entrada', () => {
        const registry = createRegistry()
        registry.add(button('b', 10))
        registry.add(button('a', 0))
        registry.add(button('c', 10))
        registry.add(button('d'))
        expect(registry.list().map(b => b.id)).toEqual(['a', 'b', 'c', 'd'])
    })

    test('remover tira só o próprio botão', () => {
        const registry = createRegistry()
        const removeA = registry.add(button('a'))
        registry.add(button('b'))
        removeA()
        removeA()
        expect(registry.list().map(b => b.id)).toEqual(['b'])
    })

    test('o mesmo id substitui o anterior e o remover antigo não apaga o novo', () => {
        const registry = createRegistry()
        const removeOld = registry.add({ ...button('a'), label: 'velho' })
        registry.add({ ...button('a'), label: 'novo' })
        removeOld()
        expect(registry.list().map(b => b.label)).toEqual(['novo'])
    })

    test('avisa quem escuta e devolve a mesma lista enquanto nada muda', () => {
        const registry = createRegistry()
        let calls = 0
        const unsubscribe = registry.subscribe(() => calls++)
        const first = registry.list()
        expect(registry.list()).toBe(first)
        registry.add(button('a'))
        expect(calls).toBe(1)
        expect(registry.list()).not.toBe(first)
        unsubscribe()
        registry.add(button('b'))
        expect(calls).toBe(1)
    })

    test('ocultar tira da barra, mas continua na tela de escolha', () => {
        const registry = createRegistry()
        registry.hide(['b'])
        registry.add(button('a'))
        registry.add(button('b'))
        expect(registry.list().map(b => b.id)).toEqual(['a'])
        expect(registry.all().map(b => b.id)).toEqual(['a', 'b'])
        registry.hide([])
        expect(registry.list().map(b => b.id)).toEqual(['a', 'b'])
    })

    test('trocar a visibilidade guarda cada id uma vez só', () => {
        expect(toggled(['a'], 'b', false)).toEqual(['a', 'b'])
        expect(toggled(['a', 'b'], 'b', false)).toEqual(['a', 'b'])
        expect(toggled(['a', 'b'], 'a', true)).toEqual(['b'])
    })

    test('limpar tira tudo', () => {
        const registry = createRegistry()
        registry.add(button('a'))
        registry.clear()
        expect(registry.list()).toEqual([])
    })
})
