import { describe, expect, test } from 'bun:test'
import { componentSlot, withoutSettings } from '../hiding'

const section = (label: string, ...settings: string[]) => ({ label, settings })

describe('withoutSettings', () => {
    const hidden = new Set(['PREMIUM', 'COLLECTIBLES_SHOP'])

    test('tira só as entradas escondidas', () =>
        expect(
            withoutSettings(
                [section('Cobrança', 'PREMIUM', 'SUBSCRIPTIONS', 'BILLING')],
                hidden,
            ),
        ).toEqual([section('Cobrança', 'SUBSCRIPTIONS', 'BILLING')]))

    test('remove a seção que ficou vazia', () =>
        expect(
            withoutSettings(
                [
                    section('Conta', 'ACCOUNT'),
                    section('Loja', 'COLLECTIBLES_SHOP'),
                ],
                hidden,
            ),
        ).toEqual([section('Conta', 'ACCOUNT')]))

    test('devolve a mesma lista quando nada muda', () => {
        const sections = [section('Conta', 'ACCOUNT')]
        expect(withoutSettings(sections, hidden)).toBe(sections)
    })

    test('não altera a lista original', () => {
        const sections = [section('Cobrança', 'PREMIUM', 'BILLING')]
        withoutSettings(sections, hidden)
        expect(sections).toEqual([section('Cobrança', 'PREMIUM', 'BILLING')])
    })
})

describe('componentSlot', () => {
    const Component = () => null

    test('usa a exportação padrão', () => {
        const module = { default: Component }
        expect(componentSlot(module, 'X')).toEqual([module, 'default'])
    })

    test('usa o componente dentro de um memo', () => {
        const memo = { $$typeof: Symbol.for('react.memo'), type: Component }
        expect(componentSlot({ default: memo }, 'X')).toEqual([memo, 'type'])
    })

    test('usa a exportação com o nome do arquivo', () => {
        const module = { NitroUpsellButton: Component }
        expect(componentSlot(module, 'NitroUpsellButton')).toEqual([
            module,
            'NitroUpsellButton',
        ])
    })

    test('não acha nada quando não há componente', () =>
        expect(componentSlot({ default: 'texto' }, 'X')).toBeUndefined())
})
