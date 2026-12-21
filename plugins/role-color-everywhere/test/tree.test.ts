import { describe, expect, test } from 'bun:test'
import { colorInOrder, mapTree, withColor } from '../tree'
import type { TreeOps } from '../tree'

interface FakeElement {
    type: string
    props: Record<string, any>
}

const el = (type: string, props: Record<string, any> = {}): FakeElement => ({
    type,
    props,
})

const ops: TreeOps<FakeElement> = {
    isElement: (node): node is FakeElement =>
        typeof node === 'object' &&
        node !== null &&
        'type' in node &&
        'props' in node,
    clone: (element, props) => ({
        ...element,
        props: { ...element.props, ...props },
    }),
}

describe('withColor', () => {
    test('coloca a cor por último', () =>
        expect(withColor({ fontSize: 12 }, '#fff')).toEqual([
            { fontSize: 12 },
            { color: '#fff' },
        ]))

    test('sem estilo anterior', () =>
        expect(withColor(undefined, '#fff')).toEqual([{ color: '#fff' }]))
})

describe('mapTree', () => {
    test('troca o elemento encontrado', () => {
        const tree = el('View', {
            children: [el('Text', { children: 'a' }), el('Icon')],
        })

        const result = mapTree(tree, ops, node =>
            node.type === 'Text'
                ? ops.clone(node, { style: { color: 'red' } })
                : undefined,
        ) as FakeElement

        expect(result.props.children[0].props.style).toEqual({ color: 'red' })
        expect(result.props.children[1]).toBe(tree.props.children[1])
    })

    test('procura dentro de outras props', () => {
        const label = el('Tag', { user: { id: '1' }, nick: null })
        const tree = el('Row', { label, leading: el('Avatar') })

        const result = mapTree(tree, ops, node =>
            node.type === 'Tag' ? ops.clone(node, { marked: true }) : undefined,
        ) as FakeElement

        expect(result.props.label.props.marked).toBe(true)
        expect(result.props.leading).toBe(tree.props.leading)
    })

    test('devolve a mesma árvore quando nada muda', () => {
        const tree = el('View', { children: [el('Text'), 'texto', null] })
        expect(mapTree(tree, ops, () => undefined)).toBe(tree)
    })

    test('não desce mais do que o limite', () => {
        let tree: FakeElement = el('Text')
        for (let i = 0; i < 40; i++) tree = el('View', { children: tree })

        const result = mapTree(tree, ops, node =>
            node.type === 'Text' ? el('Changed') : undefined,
        )
        expect(result).toBe(tree)
    })
})

describe('colorInOrder', () => {
    test('pinta cada nome com a cor da pessoa certa', () => {
        const text = [
            el('B', { children: 'Ana' }),
            ' e ',
            el('B', { children: 'Bia' }),
            ' estão digitando',
        ]

        const result = colorInOrder(
            text,
            ['#111111', '#222222'],
            ops,
        ) as FakeElement[]

        expect(result[0]!.props.style).toEqual([{ color: '#111111' }])
        expect(result[1]).toBe(' e ')
        expect(result[2]!.props.style).toEqual([{ color: '#222222' }])
    })

    test('pula quem não tem cor', () => {
        const first = el('B', { children: 'Ana' })
        const text = [first, ' e ', el('B', { children: 'Bia' })]

        const result = colorInOrder(
            text,
            [undefined, '#222222'],
            ops,
        ) as FakeElement[]
        expect(result[0]).toBe(first)
        expect(result[2]!.props.style).toEqual([{ color: '#222222' }])
    })

    test('segue a ordem dentro de listas aninhadas', () => {
        const text = [[el('B'), ' e '], el('B')]
        const result = colorInOrder(text, ['#1', '#2'], ops) as any[]
        expect(result[0][0].props.style).toEqual([{ color: '#1' }])
        expect(result[1].props.style).toEqual([{ color: '#2' }])
    })

    test('texto sem nomes fica igual', () => {
        const text = 'Várias pessoas estão digitando'
        expect(colorInOrder(text, ['#1'], ops)).toBe(text)
    })
})
