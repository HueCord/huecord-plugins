import { ActionSheetActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { getModules } from '@huecord/modules/finders'
import { withName, withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { lookupGeneratedIconComponent } from '@huecord/utils/discord'
import { createElement } from 'react'
import {
    clearChannelLogs,
    getLog,
    hasChannelLogs,
    removeLog,
    toggleHighlight,
} from './logger'
import type { FC, ReactElement, ReactNode } from 'react'
import type { MessageRecord } from './messages'

const { ActionSheet, ActionSheetRow } = Design

interface Channel {
    id: string
    guild_id?: string | null
}

type LongPressMessageActionSheet = FC<{
    message: MessageRecord
    channel: Channel
}>

interface ChannelActionSheetProps {
    channel: Channel
    onClose?: () => void
}

type ChannelActionSheet = FC<ChannelActionSheetProps>

type Element = ReactElement<{ children?: ReactNode; label?: unknown }>

interface Intl {
    intl: { string(message: unknown): string }
    t: Record<string, unknown>
    getAvailableLocales(): unknown
}

const DeleteMessageKeys = ['xwMqD7', 'MWMcg7']

export function patchMessageActionSheet(onError: (e: unknown) => void) {
    let unpatch: (() => void) | undefined
    let intl: Intl | undefined

    const unsubscribeIntl = getModules(
        withProps<Intl>('intl', 't', 'getAvailableLocales'),
        exports => {
            intl = exports
        },
    )

    const unsubscribe = getModules(
        withName<LongPressMessageActionSheet>('LongPressMessageActionSheet'),
        mod => {
            const module = mod as { default: LongPressMessageActionSheet }
            unpatch = instead(module, 'default', (args, Sheet) => {
                const tree = Reflect.apply(Sheet, undefined, args) as Element

                try {
                    const [{ message, channel }] = args
                    const log = getLog(message.id)

                    if (log?.deleted && intl)
                        removeFromActionSheet(
                            tree,
                            new Set(
                                DeleteMessageKeys.map(key =>
                                    intl!.intl.string(intl!.t[key]),
                                ),
                            ),
                        )

                    if (log)
                        addToActionSheet(
                            tree,
                            <MessageActions
                                message={message}
                                guildId={channel?.guild_id ?? undefined}
                            />,
                        )
                } catch (e) {
                    onError(e)
                }

                return tree
            })
        },
        { returnNamespace: true },
    )

    return () => {
        unsubscribeIntl()
        unsubscribe()
        unpatch?.()
    }
}

export function patchChannelActionSheet(onError: (e: unknown) => void) {
    let unpatch: (() => void) | undefined
    const wrappers = new WeakMap<ChannelActionSheet, ChannelActionSheet>()

    const wrap = (Inner: ChannelActionSheet) => {
        let Wrapper = wrappers.get(Inner)
        if (!Wrapper) {
            Wrapper = props => {
                const tree = Inner(props) as Element

                try {
                    const { channel, onClose } = props
                    if (hasChannelLogs(channel.id))
                        addToActionSheet(
                            tree,
                            <ChannelActions
                                channel={channel}
                                onClose={onClose}
                            />,
                            true,
                        )
                } catch (e) {
                    onError(e)
                }

                return tree
            }
            wrappers.set(Inner, Wrapper)
        }

        return Wrapper
    }

    const unsubscribe = getModules(
        withName<ChannelActionSheet>('ChannelLongPressActionSheet'),
        mod => {
            const module = mod as { default: ChannelActionSheet }
            unpatch = instead(module, 'default', (args, Sheet) => {
                const tree = Reflect.apply(
                    Sheet,
                    undefined,
                    args,
                ) as ReactElement<ChannelActionSheetProps> | null

                const Inner = tree?.type
                if (
                    typeof Inner !== 'function' ||
                    Inner.name !== 'ChannelLongPressActionSheetConnected'
                )
                    return tree

                return createElement(wrap(Inner as ChannelActionSheet), {
                    ...tree!.props,
                    key: tree!.key,
                })
            })
        },
        { returnNamespace: true },
    )

    return () => {
        unsubscribe()
        unpatch?.()
    }
}

function addToActionSheet(tree: unknown, group: ReactNode, beforeLast = false) {
    const sheet = findActionSheet(tree)
    if (!sheet) return

    const children = [sheet.props.children].flat().filter(Boolean)
    children.splice(
        beforeLast ? Math.max(children.length - 1, 0) : children.length,
        0,
        group,
    )
    sheet.props.children = children
}

function removeFromActionSheet(tree: unknown, labels: Set<string>) {
    const sheet = findActionSheet(tree)
    if (!sheet) return

    sheet.props.children = [sheet.props.children]
        .flat()
        .filter(Boolean)
        .flatMap(child => {
            const group = child as Element
            const rows = [group.props?.children]
                .flat()
                .filter(Boolean) as Element[]
            const kept = rows.filter(
                row => !labels.has(row.props?.label as string),
            )

            if (kept.length === rows.length) return [group]
            if (!kept.length) return []
            group.props.children = kept
            return [group]
        })
}

function findActionSheet(element: unknown): Element | undefined {
    if (!element || typeof element !== 'object') return
    if (Array.isArray(element)) {
        for (const child of element) {
            const found = findActionSheet(child)
            if (found) return found
        }
        return
    }

    const { type, props } = element as Element
    if (type === ActionSheet) return element as Element
    return findActionSheet(props?.children)
}

const closeAndRun = (action: () => void, onClose?: () => void) => () => {
    if (onClose) onClose()
    else ActionSheetActionCreators.hideActionSheet()
    action()
}

function ChannelActions({ channel, onClose }: ChannelActionSheetProps) {
    return (
        <ActionSheetRow.Group>
            <ActionSheetRow
                label="Limpar registro de mensagens"
                variant="danger"
                icon={
                    <ActionSheetRow.Icon
                        IconComponent={lookupGeneratedIconComponent(
                            'TrashIcon',
                        )}
                    />
                }
                onPress={closeAndRun(
                    () =>
                        clearChannelLogs(
                            channel.id,
                            channel.guild_id ?? undefined,
                        ),
                    onClose,
                )}
            />
        </ActionSheetRow.Group>
    )
}

function MessageActions({
    message,
    guildId,
}: {
    message: MessageRecord
    guildId?: string
}) {
    const log = getLog(message.id)
    if (!log) return null

    return (
        <ActionSheetRow.Group>
            {(log.deleted || log.removedAttachments.length > 0) && (
                <ActionSheetRow
                    label="Alternar destaque de excluídas"
                    icon={
                        <ActionSheetRow.Icon
                            IconComponent={lookupGeneratedIconComponent(
                                'EyeIcon',
                            )}
                        />
                    }
                    onPress={closeAndRun(() =>
                        toggleHighlight(message, guildId),
                    )}
                />
            )}
            <ActionSheetRow
                label="Remover histórico"
                variant="danger"
                icon={
                    <ActionSheetRow.Icon
                        IconComponent={lookupGeneratedIconComponent(
                            'TrashIcon',
                        )}
                    />
                }
                onPress={closeAndRun(() => removeLog(message, guildId))}
            />
        </ActionSheetRow.Group>
    )
}
