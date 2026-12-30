import { getModules } from '@huecord/modules/finders'
import { createFilterGenerator } from '@huecord/modules/finders/filters'
import { after, before } from '@huecord/patcher'
import { findInReactFiber, useReRender } from '@huecord/utils/react'
import { SettingsComponent } from './settings'
import { DefaultSettings, withDefaults } from './shared'
import type {
    Filter,
    FilterGenerator,
    FilterScopes,
} from '@huecord/modules/finders/filters'
import type { FC, MemoExoticComponent, ReactElement, RefObject } from 'react'
import type { Settings } from './shared'

let reRenderActions: ReturnType<typeof useReRender> | undefined
let reRenderHooked = false

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    async start({ cleanup, jsonStorage: storage }) {
        const getSettings = () => withDefaults(storage.cache)
        const patchedOnDismissActions = new WeakSet<
            ActionsRef['onDismissActions']
        >()
        let stopped = false

        cleanup(
            () => {
                stopped = true
            },
            storage.subscribe(_ => {
                reRenderActions?.()
            }),
            getModules(
                withMemoizedNamedExoticComponent<{
                    hasPendingAttachments: boolean
                    canSendVoiceMessage: boolean
                }>('ChatInputSendButton'),
                ChatInputSendButton => {
                    cleanup(
                        after(ChatInputSendButton, 'type', tree => {
                            const node = findInReactFiber(
                                tree as ReactElement,
                                (
                                    tree,
                                ): tree is {
                                    props: {
                                        items: Array<{
                                            isOnCooldown: boolean
                                            sendEnabled: boolean
                                            sendVoiceMessageEnabled: boolean
                                        }>
                                    }
                                } => Array.isArray(tree.props?.items),
                            )

                            if (!node) return tree

                            const {
                                props: {
                                    items: [item],
                                },
                            } = node

                            if (!item) return tree

                            const { collapse, hide } = getSettings()

                            if (item.sendVoiceMessageEnabled)
                                item.sendVoiceMessageEnabled = !hide.voice

                            const { sendEnabled } = item

                            reRenderActions?.()

                            if (collapse.send) {
                                if (!sendEnabled) return null
                            }

                            return tree
                        }),
                    )
                },
            ),
            getModules(
                withMemoizedNamedExoticComponent<{
                    shouldShowGiftButton: boolean
                    ref: RefObject<ActionsRef | null> | undefined
                }>('ChatInputRightActions'),
                ChatInputRightActions => {
                    cleanup(
                        before(ChatInputRightActions, 'type', args => {
                            const [props] = args

                            props.shouldShowGiftButton =
                                !getSettings().hide.gift

                            return args
                        }),
                        before(ChatInputRightActions, 'type', args => {
                            const ref = args[0].ref

                            if (ref) {
                                requestAnimationFrame(() => {
                                    const { current } = ref
                                    if (!current) return

                                    const { onDismissActions } = current

                                    if (
                                        patchedOnDismissActions.has(
                                            onDismissActions,
                                        )
                                    )
                                        return

                                    const patched = () =>
                                        (stopped ||
                                        getSettings().collapse.actions
                                            ? onDismissActions
                                            : current.onShowActions
                                        ).call(current)

                                    patchedOnDismissActions.add(patched)
                                    current.onDismissActions = patched
                                })
                            }

                            return args
                        }),
                    )

                    if (reRenderHooked) return
                    reRenderHooked = true
                    before(ChatInputRightActions, 'type', args => {
                        reRenderActions = useReRender()
                        return args
                    })
                },
            ),
        )

        await storage.get()
        reRenderActions?.()
    },
    stop() {
        reRenderActions?.()
    },
    SettingsComponent,
})

type WithMemoizedNamedExoticComponent = FilterGenerator<
    <P = object>(
        name: string,
    ) => Filter<{
        Result: MemoExoticComponent<FC<P>>
        Scopes: [typeof FilterScopes.Initialized]
    }>
>

const withMemoizedNamedExoticComponent = createFilterGenerator(
    ([name], _, exports) =>
        exports?.type?.length === 1 && exports.type.displayName === name,
    ([name]) => `memoizedNamedExoticComponent(${name})`,
) as WithMemoizedNamedExoticComponent

interface ActionsRef {
    onDismissActions(): void
    onShowActions(): void
}
