import { describe, expect, test } from 'bun:test'
import { colorMentions } from '../mentions'
import type { MentionColor } from '../colors'
import type { ContentNode } from '../mentions'

const colors: Record<string, MentionColor> = {
    'guild:alice': { roleColor: 0xff0000 },
    'other:alice': { roleColor: 0x00ff00 },
}

const resolve = (userId: string, guildId: string) =>
    colors[`${guildId}:${userId}`]

const mention = (userId: string, guildId?: string | null): ContentNode => ({
    type: 'mention',
    userId,
    guildId,
    content: [{ type: 'text', content: `@${userId}` }],
})

describe('colorMentions', () => {
    test('pinta a menção com a cor do membro', () => {
        const [node] = colorMentions([mention('alice', 'guild')], null, resolve)
        expect(node!.roleColor).toBe(0xff0000)
    })

    test('usa o servidor da mensagem quando a menção não tem', () => {
        const [node] = colorMentions([mention('alice')], 'other', resolve)
        expect(node!.roleColor).toBe(0x00ff00)
    })

    test('mantém a lista quando nada muda', () => {
        const nodes = [mention('bob', 'guild'), { type: 'text', content: 'oi' }]
        expect(colorMentions(nodes, 'guild', resolve)).toBe(nodes)
    })

    test('sem servidor não pinta', () => {
        const nodes = [mention('alice')]
        expect(colorMentions(nodes, null, resolve)).toBe(nodes)
    })

    test('não mexe em menções de cargo', () => {
        const role: ContentNode = {
            type: 'mention',
            roleId: '1',
            guildId: 'guild',
            roleColor: 0x0000ff,
        }
        expect(colorMentions([role], 'guild', resolve)[0]).toBe(role)
    })

    test('não sobrescreve uma cor que já existe', () => {
        const node = { ...mention('alice', 'guild'), roleColor: 0x111111 }
        expect(colorMentions([node], 'guild', resolve)[0]).toBe(node)
    })

    test('entra em spoilers, citações e listas', () => {
        const nodes: ContentNode[] = [
            { type: 'spoiler', content: [mention('alice', 'guild')] },
            {
                type: 'list',
                items: [[{ type: 'text', content: '-' }], [mention('alice')]],
            },
        ]

        const [spoiler, list] = colorMentions(nodes, 'guild', resolve)
        const inner = (spoiler!.content as ContentNode[])[0]!
        expect(inner.roleColor).toBe(0xff0000)
        expect(list!.items![0]).toBe(nodes[1]!.items![0]!)
        expect(list!.items![1]![0]!.roleColor).toBe(0xff0000)
    })

    test('inclui o gradiente', () => {
        const gradient: MentionColor = {
            roleColor: 1,
            roleColors: { primaryColor: 1, secondaryColor: 2 },
        }
        const [node] = colorMentions([mention('x', 'g')], null, () => gradient)
        expect(node!.roleColors).toEqual(gradient.roleColors)
    })
})
