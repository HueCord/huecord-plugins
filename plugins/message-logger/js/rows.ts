import { Tokens } from '@huecord/discord/common/tokens'
import { Stores } from '@huecord/discord/flux'
import { processColor } from 'react-native'
import { getLog, takeChanged } from './logger'
import { canStyleText, setDimmed } from './native'
import { Markers, text, withTags } from './tags'
import type { DiscordModules } from '@huecord/discord/types'
import type { Log } from './history'
import type { MessageRecord } from './messages'
import type { ContentNode } from './tags'

export interface GenerateArgs {
    message: MessageRecord
}

export interface MessageRow {
    type?: number
    changeType?: number
    message?: RowMessage
}

interface RowMessage {
    id: string
    content?: ContentNode[]
    textColor?: number
    timestampColor?: number
}

export interface RowManager {
    generate(args: GenerateArgs): MessageRow
}

const MessageRowType = 1
const UpdateChangeType = 2

const MentionTypes = new Set(['mention', 'channelMention'])

type ThemeStore = DiscordModules.Flux.Store<{ theme: string }>

export function styleRow(
    row: MessageRow,
    args: GenerateArgs,
    generate: (args: GenerateArgs) => MessageRow,
) {
    const message = row?.type === MessageRowType ? row.message : undefined
    if (!message) return

    if (takeChanged(message.id)) row.changeType = UpdateChangeType

    const log = getLog(message.id)
    if (log) styleMessage(message, log, args, generate)
    dimAttachments(message.id, log, args)
}

function styleMessage(
    message: RowMessage,
    log: Log,
    args: GenerateArgs,
    generate: (args: GenerateArgs) => MessageRow,
) {
    const styled = canStyleText()
    const flagged = log.deleted && log.highlighted

    if (log.edits.length || flagged)
        message.content = withTags(
            message.content ?? [],
            log,
            edit =>
                generate({
                    ...args,
                    message: withContent(args.message, edit.content),
                }).message?.content ?? [text(edit.content)],
            styled,
        )

    if (!flagged) return
    const color = criticalColor()
    message.textColor = color
    message.timestampColor = color
    if (message.content && styled)
        message.content = colorMentions(message.content, color)
}

function dimAttachments(id: string, log: Log | undefined, args: GenerateArgs) {
    const attachments = args.message.attachments.map(({ id }) => id)
    const dimmed = new Set(
        !log?.highlighted
            ? []
            : log.deleted
              ? attachments
              : log.removedAttachments.map(({ id }) => id),
    )
    setDimmed(dimmed, true)
    setDimmed(
        attachments.filter(id => !dimmed.has(id)),
        false,
    )
    setDimmed([id], !!(log?.deleted && log.highlighted))
}

const withContent = (record: MessageRecord, content: string): MessageRecord =>
    Object.assign(Object.create(Object.getPrototypeOf(record)), record, {
        content,
    })

function colorMentions(nodes: ContentNode[], color: number): ContentNode[] {
    return nodes.flatMap(node => {
        if (node.type && MentionTypes.has(node.type))
            return [
                text(
                    `${Markers.mentionStart}${color}${Markers.mentionSeparator}`,
                ),
                node,
                text(Markers.mentionEnd),
            ]

        if (Array.isArray(node.content))
            node = { ...node, content: colorMentions(node.content, color) }
        if (Array.isArray(node.items))
            node = {
                ...node,
                items: node.items.map(item => colorMentions(item, color)),
            }

        return [node]
    })
}

function criticalColor() {
    const theme = (Stores.ThemeStore as ThemeStore).theme
    const { colors, internal } = Tokens.default

    return processColor(
        internal.resolveSemanticColor(theme, colors.TEXT_FEEDBACK_CRITICAL),
    ) as number
}
