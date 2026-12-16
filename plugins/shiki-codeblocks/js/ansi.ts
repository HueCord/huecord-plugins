import { Stores } from '@huecord/discord/flux'
import type { DiscordModules } from '@huecord/discord/types'

interface StoredMessage {
    content?: string
    messageSnapshots?: { message?: { content?: string } }[]
}

type MessageStore = DiscordModules.Flux.Store<{
    getMessage(channelId: string, messageId: string): StoredMessage | undefined
}>

// biome-ignore lint/suspicious/noControlCharactersInRegex: matching escape sequences is the point
const EscapeSequence = /\u001b\[[\d;]*[A-Za-z]/g
const AnsiBlock = /```ansi[^\S\n]*\n([\s\S]*?)```/gi

export function isAnsi(lang: string) {
    return lang.trim().toLowerCase() === 'ansi'
}

export function stripAnsi(text: string) {
    return text.replace(EscapeSequence, '').trimEnd()
}

export function getRawAnsiBlocks(row: unknown) {
    const message = (row as { message?: { id?: string; channelId?: string } })
        ?.message
    if (!message?.id || !message.channelId) return

    const stored = (Stores.MessageStore as MessageStore).getMessage(
        message.channelId,
        message.id,
    )
    if (!stored) return

    const blocks = new Map<string, string>()
    const contents = [
        stored.content,
        ...(stored.messageSnapshots ?? []).map(
            snapshot => snapshot.message?.content,
        ),
    ]

    for (const content of contents)
        if (content)
            for (const [, raw] of content.matchAll(AnsiBlock))
                blocks.set(stripAnsi(raw!), raw!.trimEnd())

    return blocks
}
