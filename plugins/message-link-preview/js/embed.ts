import { Modules } from './discord'
import type { Link, RowMessage } from './types'

const EmbedIdPrefix = 'palmdevs.message-link-preview:'

export function createEmbed(link: Link, message: RowMessage, status: string) {
    const channelLink = `https://discord.com/channels/${link.guildId}/${link.channelId}`

    return {
        id: EmbedIdPrefix + link.messageId,
        type: 'rich',
        spoiler: '',
        obscure: '',
        obscureAwaitingScan: '',
        verifyAge: false,
        obscureHideControls: false,
        obscureIsOpaque: false,
        rawDescription: channelLink,
        description: channelHeader(link, channelLink, message.channelId),
        footer: status ? { content: status } : undefined,
        fields: [],
        headerTextColor: message.textColor,
        bodyTextColor: message.textColor,
    }
}

function channelHeader(link: Link, channelLink: string, chatChannelId: string) {
    return Modules.MarkupParsers!.parseEmbedTitleMarkup(
        channelLink,
        chatChannelId,
    ).map(node => {
        if (node.type !== 'channelMention') return node

        const mention = {
            ...node,
            messageId: link.messageId,
            originalLink: link.url,
        }

        const last = Array.isArray(node.content) ? node.content[0] : undefined
        if (
            node.inContent &&
            last?.type === 'channel' &&
            last.iconType === 'message'
        ) {
            mention.inContent = null
            mention.content = node.inContent
        }

        return mention
    })
}
