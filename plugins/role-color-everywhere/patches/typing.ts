import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { isKnownUser, nameColor, reactOps } from '../discord'
import { colorInOrder } from '../tree'
import type { ReactNode } from 'react'
import type { PatchContext } from './context'

interface TypingTextOptions {
    channelId?: string
    guildId?: string | null
    typingUserIds?: string[]
}

interface TypingTextModule {
    default(options: TypingTextOptions): ReactNode
}

export function patchTyping({ cleanup, enabled, report }: PatchContext) {
    cleanup(
        getModuleWithImportedPath<TypingTextModule>(
            'modules/chat/useTypingText.tsx',
            module => {
                cleanup(
                    instead(module, 'default', (args, original) => {
                        const text = original(...args)
                        if (!enabled('typing')) return text

                        try {
                            const [{ guildId, typingUserIds }] = args
                            if (!guildId || !typingUserIds?.length) return text

                            const colors = typingUserIds
                                .filter(isKnownUser)
                                .map(userId => nameColor(guildId, userId))

                            return colorInOrder(
                                text,
                                colors,
                                reactOps,
                            ) as ReactNode
                        } catch (error) {
                            report('quem está digitando', error)
                            return text
                        }
                    }),
                )
            },
        ),
    )
}
