import { describe, expect, test } from 'bun:test'
import { Markers, text, withTags } from '../js/tags'
import type { ContentNode } from '../js/tags'

const plain = (nodes: ContentNode[]) => nodes.map(node => node.content).join('')
const readable = (nodes: ContentNode[]) =>
    plain(nodes)
        .replace(/\uE0A8-?\d+\uE0A9(.+?)\uE0AA/gu, '<$1>')
        .replaceAll(Markers.historyStart, '{')
        .replaceAll(Markers.historyEnd, '}')

const edit = (content: string) => ({ content, at: 0 })
const show = (log: Partial<Parameters<typeof withTags>[1]>, styled = true) =>
    readable(
        withTags(
            [text('agora')],
            { edits: [], deleted: false, highlighted: true, ...log },
            ({ content }) => [text(content)],
            styled,
        ),
    )

describe('etiquetas', () => {
    test('editada mostra cada texto antigo e depois o atual', () => {
        expect(show({ edits: [edit('um'), edit('dois')] })).toBe(
            '<Antes> {um}\n<Antes> {dois}\n<Editada> agora',
        )
    })

    test('apagada e editada junto mostra as duas etiquetas', () => {
        expect(show({ deleted: true })).toBe('<Apagada> agora')
        expect(show({ deleted: true, edits: [edit('um')] })).toBe(
            '<Antes> {um}\n<Apagada> <Editada> agora',
        )
    })

    test('sem destaque, a apagada fica sem etiqueta', () => {
        expect(show({ deleted: true, highlighted: false })).toBe('agora')
    })

    test('sem a parte nativa, usa texto simples', () => {
        expect(show({ deleted: true, edits: [edit('um')] }, false)).toBe(
            '[Antes] um\n[Apagada] [Editada] agora',
        )
    })
})
