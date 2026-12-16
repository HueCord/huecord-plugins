import { Design } from '@huecord/discord/design'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { after, instead } from '@huecord/patcher'
import { cloneElement, isValidElement } from 'react'
import {
    ChannelTypingIndicator,
    TypingText,
    useChannelTypingIndicator,
} from './components'
import SettingsComponent from './settings'
import { DefaultSettings, setStorage } from './shared'
import {
    findElement,
    insertElementBefore,
    replaceElement,
    wrapComponent,
} from './shared.react'
import type { FC, MemoExoticComponent, ReactElement, ReactNode } from 'react'
import type { BasicChannel, Settings } from './shared'

export type { Settings } from './shared'

interface TypingIndicatorInnerProps {
    channel: BasicChannel
    typingUserIds: string[]
    transitionState: number
    cleanUp: () => void
}

type TypingProps = Pick<TypingIndicatorInnerProps, 'channel' | 'typingUserIds'>

interface CustomTypingIndicatorProps extends TypingProps {
    config: unknown
    username: string
    onPress: () => void
}

type RenderTypingIndicator = (
    key: string,
    item: { channel: BasicChannel; typingUserIds: string[] },
    transitionState: number,
    cleanUp: () => void,
) => ReactElement<TypingIndicatorInnerProps, FC<TypingIndicatorInnerProps>>

type MemoComponent<P> = MemoExoticComponent<FC<P>> & { type: FC<P> }

interface TextChannelProps {
    channel: BasicChannel
    selected: boolean
    muted: boolean
    isSuggestedSection: boolean
}

interface ThreadChannelProps {
    threadId: string
    threadIndex: number
    threadCount: number
    selected: boolean
}

interface ThreadChannelInnerProps extends ThreadChannelProps {
    channel: BasicChannel
}

interface ThreadChannelItemProps {
    channel: BasicChannel
    muted: boolean
    channelInfo: ReactNode
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        if (plugin.startedLate) {
            plugin.requireReload()
            return
        }

        setStorage(jsonStorage)

        cleanup(
            getModules(
                withProps<{
                    default: MemoComponent<{ channel: BasicChannel }>
                    useTypingUserIdsForDisplay: unknown
                }>('useTypingUserIdsForDisplay'),
                TypingIndicatorModule => {
                    cleanup(patchTypingIndicator(TypingIndicatorModule.default))
                },
            ),
            getModules(
                withProps<{ renderChannelListItem(...args: any[]): ReactNode }>(
                    'renderChannelListItem',
                ),
                ChannelListItemModule => {
                    cleanup(patchChannelList(ChannelListItemModule))
                },
            ),
        )
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
    SettingsComponent,
})

const patchedRenderItems = new WeakMap<
    RenderTypingIndicator,
    RenderTypingIndicator
>()

function patchTypingIndicator(
    TypingIndicator: MemoComponent<{ channel: BasicChannel }>,
) {
    return after(TypingIndicator, 'type', tree => {
        const transitionItem = tree as ReactElement<{
            renderItem: RenderTypingIndicator
        }>

        const renderItem = transitionItem?.props?.renderItem
        if (typeof renderItem !== 'function') return tree

        let patchedRenderItem = patchedRenderItems.get(renderItem)
        if (!patchedRenderItem) {
            patchedRenderItem = (...args) => {
                const element = renderItem(...args)
                if (
                    !isValidElement(element) ||
                    typeof element.type !== 'function'
                )
                    return element

                const Inner = wrapComponent(element.type, patchTypingView)
                return <Inner key={element.key} {...element.props} />
            }

            patchedRenderItems.set(renderItem, patchedRenderItem)
        }

        return cloneElement(transitionItem, { renderItem: patchedRenderItem })
    })
}

function patchTypingView(
    tree: ReactNode,
    { channel, typingUserIds }: TypingProps,
) {
    if (!typingUserIds.length) return tree

    return replaceElement(
        tree,
        element => isTypingText(element) || isCustomTypingIndicator(element),
        element => {
            if (isTypingText(element))
                return (
                    <TypingText
                        text={element}
                        channel={channel}
                        typingUserIds={typingUserIds}
                    />
                )

            const CustomTypingIndicator = wrapComponent(
                element.type as FC<CustomTypingIndicatorProps>,
                patchTypingView,
            )

            return (
                <CustomTypingIndicator
                    key={element.key}
                    {...element.props}
                    channel={channel}
                    typingUserIds={typingUserIds}
                />
            )
        },
    )
}

const isTypingText = (element: ReactElement<any>) =>
    element.type === Design.Text

const isCustomTypingIndicator = (element: ReactElement<any>) =>
    'config' in element.props &&
    'username' in element.props &&
    typeof element.type === 'function'

function patchChannelList(ChannelListItemModule: {
    renderChannelListItem(...args: any[]): ReactNode
}) {
    let unpatchTextChannel: (() => unknown) | undefined

    const unpatchRenderItem = after(
        ChannelListItemModule,
        'renderChannelListItem',
        tree => {
            if (!unpatchTextChannel) {
                const row = findElement<TextChannelProps>(
                    tree,
                    element =>
                        'isSuggestedSection' in element.props &&
                        element.props.channel != null &&
                        typeof (element.type as MemoComponent<TextChannelProps>)
                            ?.type === 'function',
                )

                if (row)
                    unpatchTextChannel = patchTextChannel(
                        row.type as MemoComponent<TextChannelProps>,
                    )
            }

            return replaceElement(
                tree,
                element =>
                    'threadId' in element.props &&
                    !('channel' in element.props) &&
                    typeof element.type === 'function',
                thread => {
                    const ThreadChannel = wrapComponent(
                        thread.type as FC<ThreadChannelProps>,
                        patchThreadChannelView,
                    )

                    return <ThreadChannel key={thread.key} {...thread.props} />
                },
            )
        },
    )

    return () => {
        unpatchRenderItem()
        unpatchTextChannel?.()
    }
}

const isChannelTrailing = (element: ReactElement<any>) =>
    'isChannelSelected' in element.props

function patchTextChannel(TextChannel: MemoComponent<TextChannelProps>) {
    return instead(TextChannel, 'type', function (args, orig) {
        const [{ channel, muted }] = args

        return insertElementBefore(
            Reflect.apply(orig, this, args) as ReactNode,
            isChannelTrailing,
            <ChannelTypingIndicator
                key="better-typing-indicators"
                channel={channel}
                muted={muted}
            />,
        )
    })
}

function patchThreadChannelView(tree: ReactNode) {
    if (!isValidElement<ThreadChannelInnerProps>(tree)) return tree
    if (typeof tree.type !== 'function' || !tree.props.channel) return tree

    const ThreadChannelInner = wrapComponent(
        tree.type as FC<ThreadChannelInnerProps>,
        useThreadChannelInnerView,
    )

    return <ThreadChannelInner key={tree.key} {...tree.props} />
}

const isThreadChannelItem = (element: ReactElement<any>) =>
    'channelInfo' in element.props && 'channel' in element.props

function useThreadChannelInnerView(
    tree: ReactNode,
    { channel }: ThreadChannelInnerProps,
) {
    const item = findElement<ThreadChannelItemProps>(tree, isThreadChannelItem)
    const indicator = useChannelTypingIndicator(channel, item?.props.muted)

    if (!item || !indicator) return tree

    return replaceElement(tree, isThreadChannelItem, item => {
        const { channelInfo } = item.props as ThreadChannelItemProps

        return cloneElement(item, {
            channelInfo: (
                <>
                    {indicator}
                    {channelInfo}
                </>
            ),
        })
    })
}
