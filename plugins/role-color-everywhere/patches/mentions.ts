import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'
import { mentionColor } from '../discord'
import { colorMentions } from '../mentions'
import type { ContentNode } from '../mentions'
import type { PatchContext } from './context'

interface RowManager {
    prototype: {
        generate(row: unknown): MessageRow
    }
}

interface MessageRow {
    type?: number
    message?: RowMessage
}

interface RowMessage {
    guildId?: string | null
    content?: ContentNode[]
    referencedMessage?: { message?: RowMessage }
}

const MessageRowType = 1

function recolor(message: RowMessage, fallbackGuildId?: string | null) {
    if (!message.content) return

    message.content = colorMentions(
        message.content,
        message.guildId || fallbackGuildId,
        mentionColor,
    )
}

export function patchMentions({ cleanup, enabled, report }: PatchContext) {
    cleanup(
        getModules(withName<RowManager>('RowManager'), ({ prototype }) => {
            cleanup(
                after(prototype, 'generate', row => {
                    if (!enabled('mentions')) return row

                    const message =
                        row?.type === MessageRowType ? row.message : undefined
                    if (!message) return row

                    try {
                        recolor(message)

                        const reply = message.referencedMessage?.message
                        if (reply) recolor(reply, message.guildId)
                    } catch (error) {
                        report('as menções', error)
                    }

                    return row
                }),
            )
        }),
    )
}
