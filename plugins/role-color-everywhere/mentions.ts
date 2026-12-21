import type { MentionColor, MentionGradient } from './colors'

export interface ContentNode {
    type?: string
    content?: unknown
    items?: ContentNode[][]
    userId?: string
    roleId?: string
    guildId?: string | null
    roleColor?: number
    roleColors?: MentionGradient
}

export type MentionColorResolver = (
    userId: string,
    guildId: string,
) => MentionColor | undefined

export function colorMentions(
    nodes: ContentNode[],
    guildId: string | null | undefined,
    resolve: MentionColorResolver,
): ContentNode[] {
    let changed = false

    const result = nodes.map(node => {
        const updated = colorNode(node, guildId, resolve)
        if (updated !== node) changed = true
        return updated
    })

    return changed ? result : nodes
}

function colorNode(
    node: ContentNode,
    guildId: string | null | undefined,
    resolve: MentionColorResolver,
): ContentNode {
    if (node.type === 'mention') return colorMention(node, guildId, resolve)

    if (Array.isArray(node.content)) {
        const content = colorMentions(node.content, guildId, resolve)
        if (content !== node.content) return { ...node, content }
    }

    if (node.type === 'list' && node.items) {
        const items = node.items.map(item =>
            colorMentions(item, guildId, resolve),
        )
        if (items.some((item, i) => item !== node.items![i]))
            return { ...node, items }
    }

    return node
}

function colorMention(
    node: ContentNode,
    fallbackGuildId: string | null | undefined,
    resolve: MentionColorResolver,
): ContentNode {
    if (!node.userId || node.roleId || node.roleColor) return node

    const guildId = node.guildId || fallbackGuildId
    if (!guildId) return node

    const color = resolve(node.userId, guildId)
    return color ? { ...node, ...color } : node
}
