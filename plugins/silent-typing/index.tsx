import { ToastActionCreators } from '@huecord/discord/actions'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { onFluxEventDispatched } from '@huecord/discord/flux'
import {
    getModuleWithImportedPath,
    lookupModuleWithImportedPath,
} from '@huecord/discord/utils/modules/finders'
import { after } from '@huecord/patcher'
import { lookupGeneratedIconComponent } from '@huecord/utils/discord'
import { proxify } from '@huecord/utils/proxy'
import { findInReactFiber } from '@huecord/utils/react'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { JsonStorage } from '@huecord/json-storage'
import type { FC, MemoExoticComponent, ReactElement, ReactNode } from 'react'
import type { ImageStyle, StyleProp } from 'react-native'
import type { Settings } from './shared'

let storage: JsonStorage<Settings>

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage }) {
        storage = jsonStorage

        cleanup(
            onFluxEventDispatched('TYPING_START_LOCAL', payload =>
                (storage.cache?.enabled ?? DefaultSettings.enabled)
                    ? undefined
                    : payload,
            ),
            getModuleWithImportedPath<{ default: MemoExoticComponent<FC> }>(
                'modules/chat_input/native/action_buttons/ChatInputActions.tsx',
                ({ default: ChatInputActions }) => {
                    cleanup(
                        after(ChatInputActions, 'type', tree =>
                            insertButton(tree as ReactElement, 'left'),
                        ),
                    )
                },
            ),
            getModuleWithImportedPath<{ default: MemoExoticComponent<FC> }>(
                'modules/chat_input/native/action_buttons/ChatInputRightActions.tsx',
                ({ default: ChatInputRightActions }) => {
                    cleanup(
                        after(ChatInputRightActions, 'type', tree =>
                            insertButton(tree as ReactElement, 'right'),
                        ),
                    )
                },
            ),
        )
    },
    SettingsComponent,
})

const button = <SilentTypingButton key="silent-typing" />

function insertButton(tree: ReactElement, side: Settings['button']) {
    const node = findInReactFiber(
        tree,
        (node): node is { props: { children: ReactNode[] } } =>
            Array.isArray(node.props?.children),
    )
    if (!node) return tree

    const { children } = node.props
    const index = children.indexOf(button)
    if (index !== -1) children.splice(index, 1)

    if ((storage.cache?.button ?? DefaultSettings.button) === side) {
        if (side === 'left') children.push(button)
        else children.unshift(button)
    }

    return tree
}

const ChatInputActionButtonPath =
    'modules/chat_input/native/action_buttons/ChatInputActionButton.tsx'

function SilentTypingButton() {
    const { enabled } = {
        ...DefaultSettings,
        ...storage.use(x => 'enabled' in x),
    }
    const KeyboardIcon = lookupGeneratedIconComponent('KeyboardIcon')!
    const [ChatInputActionButton, setChatInputActionButton] = useState(
        () =>
            lookupModuleWithImportedPath<ChatInputActionButtonModule>(
                ChatInputActionButtonPath,
            )[0]?.default,
    )

    useEffect(() => {
        if (ChatInputActionButton) return

        return getModuleWithImportedPath<ChatInputActionButtonModule>(
            ChatInputActionButtonPath,
            ({ default: Button }) => setChatInputActionButton(() => Button),
        )
    }, [ChatInputActionButton])

    if (!ChatInputActionButton) return null

    return (
        <ChatInputActionButton
            accessibilityLabel="Alternar digitação silenciosa"
            accessibilityState={{ checked: enabled }}
            IconComponent={enabled ? KeyboardOffIcon : KeyboardIcon}
            onPress={() => {
                storage.set({ enabled: !enabled })
                ToastActionCreators.open(`HUECORD_SILENT_TYPING_${enabled}`, {
                    icon: KeyboardIcon,
                    text: `Digitação silenciosa ${enabled ? 'desativada' : 'ativada'}`,
                })
            }}
        />
    )
}

function KeyboardOffIcon(props: IconProps) {
    const styles = useStyles()

    const KeyboardIcon = lookupGeneratedIconComponent('KeyboardIcon')!
    const { width = 24, height = 24 } = StyleSheet.flatten(
        props.style,
    ) as ImageStyle & {
        width?: number
        height?: number
    }
    const length = Math.hypot(width, height) * 0.85

    return (
        <View>
            <KeyboardIcon {...props} />
            <View
                style={[
                    styles.slash,
                    {
                        width: length,
                        top: (height - SlashHeight) / 2,
                        left: (width - length) / 2,
                    },
                ]}
            />
        </View>
    )
}

const SlashBorderWidth = 2
const SlashHeight = 2 + SlashBorderWidth * 2

const useStyles = proxify(() =>
    Design.createStyles({
        slash: {
            position: 'absolute',
            height: SlashHeight,
            backgroundColor: Tokens.default.colors.ICON_FEEDBACK_CRITICAL,
            borderWidth: SlashBorderWidth,
            borderColor:
                Tokens.default.colors.MOBILE_CHATINPUT_BACKGROUND_DEFAULT,
            borderRadius: SlashHeight / 2,
            transform: [{ rotate: '-45deg' }],
        },
    }),
)

interface IconProps {
    style: StyleProp<ImageStyle>
}

interface ChatInputActionButtonModule {
    default: FC<ChatInputActionButtonProps>
}

interface ChatInputActionButtonProps {
    accessibilityLabel: string
    accessibilityState?: { checked?: boolean }
    IconComponent: FC<IconProps>
    onPress(): void
}
