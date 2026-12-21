import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { guildIdOfChannel, nameColor, reactOps } from '../discord'
import { mapTree, withColor } from '../tree'
import type { ReactNode } from 'react'
import type { PatchContext } from './context'

interface ReactionsContentProps {
    channelId?: string
}

interface ReactionsContentModule {
    MessageReactionsContent(props: ReactionsContentProps): ReactNode
}

type RenderItem = (...args: unknown[]) => ReactNode

interface CachedRenderItem {
    guildId: string
    renderItem: RenderItem
}

const cache = new WeakMap<RenderItem, CachedRenderItem>()

function isReactorList(props: Record<string, unknown>) {
    return (
        typeof props.renderItem === 'function' &&
        'sections' in props &&
        'renderQuickActions' in props
    )
}

function isUserTag(props: Record<string, any>) {
    return typeof props.user?.id === 'string' && 'nick' in props
}

function colorRow(row: ReactNode, guildId: string) {
    return mapTree(row, reactOps, element => {
        const { props } = element
        if (!isUserTag(props)) return

        const color = nameColor(guildId, props.user.id)
        if (!color) return element

        return reactOps.clone(element, {
            nicknameStyle: withColor(props.nicknameStyle, color),
            usernameStyle: withColor(props.usernameStyle, color),
        })
    }) as ReactNode
}

function coloredRenderItem(renderItem: RenderItem, guildId: string) {
    const cached = cache.get(renderItem)
    if (cached?.guildId === guildId) return cached.renderItem

    const colored: RenderItem = (...args) =>
        colorRow(renderItem(...args), guildId)

    cache.set(renderItem, { guildId, renderItem: colored })
    return colored
}

export function patchReactions({ cleanup, enabled, report }: PatchContext) {
    cleanup(
        getModuleWithImportedPath<ReactionsContentModule>(
            'modules/reactions/native/MessageReactionsContent.tsx',
            module => {
                cleanup(
                    instead(
                        module,
                        'MessageReactionsContent',
                        (args, original) => {
                            const tree = original(...args)
                            if (!enabled('reactions')) return tree

                            try {
                                const guildId = guildIdOfChannel(
                                    args[0]?.channelId,
                                )
                                if (!guildId) return tree

                                return mapTree(tree, reactOps, element =>
                                    isReactorList(element.props)
                                        ? reactOps.clone(element, {
                                              renderItem: coloredRenderItem(
                                                  element.props.renderItem,
                                                  guildId,
                                              ),
                                          })
                                        : undefined,
                                ) as ReactNode
                            } catch (error) {
                                report('a lista de reações', error)
                                return tree
                            }
                        },
                    ),
                )
            },
        ),
    )
}
