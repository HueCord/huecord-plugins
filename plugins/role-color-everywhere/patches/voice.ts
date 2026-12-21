import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { nameColorOf } from '../colors'
import { nameColor, reactOps } from '../discord'
import { mapTree, withColor } from '../tree'
import type { ReactNode } from 'react'
import type { MemberColors } from '../colors'
import type { PatchContext } from './context'

interface VoiceUserNameProps {
    user?: { id: string } | null
    member?: MemberColors | null
    guildId?: string | null
    color?: string
    variant?: string
}

interface VoiceUserNameModule {
    default(props: VoiceUserNameProps): ReactNode
}

function isNameText(
    textProps: Record<string, unknown>,
    props: VoiceUserNameProps,
) {
    return (
        textProps.lineClamp === 1 &&
        'onLayout' in textProps &&
        textProps.variant === props.variant &&
        textProps.color === props.color
    )
}

export function patchVoice({ cleanup, enabled, report }: PatchContext) {
    cleanup(
        getModuleWithImportedPath<VoiceUserNameModule>(
            'modules/guild_sidebar/native/VoiceUserNameItem.tsx',
            module => {
                cleanup(
                    instead(module, 'default', (args, original) => {
                        const tree = original(...args)
                        if (!enabled('voice')) return tree

                        try {
                            const [props] = args
                            const color =
                                nameColorOf(props.member) ??
                                nameColor(props.guildId, props.user?.id)
                            if (!color) return tree

                            return mapTree(tree, reactOps, element =>
                                isNameText(element.props, props)
                                    ? reactOps.clone(element, {
                                          style: withColor(
                                              element.props.style,
                                              color,
                                          ),
                                      })
                                    : undefined,
                            ) as ReactNode
                        } catch (error) {
                            report('os nomes nos canais de voz', error)
                            return tree
                        }
                    }),
                )
            },
        ),
    )
}
