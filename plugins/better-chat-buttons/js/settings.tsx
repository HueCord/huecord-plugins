import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { withDefaults } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const {
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export function SettingsComponent({ api }: Props) {
    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <Text
                        color="text-feedback-critical"
                        variant="text-md/semibold"
                        style={{ textAlign: 'center' }}
                    >
                        ❗ As mudanças só valem depois de reiniciar o app
                    </Text>
                    <HideActionButtonsSetting api={api} />
                    <ActionButtonsCollapseBehaviorSetting api={api} />
                    <SendButtonCollapseBehaviorSetting api={api} />
                </Stack>
            </ScrollView>
        </Page>
    )
}

function HideActionButtonsSetting({ api }: Props) {
    return (
        <TableRowGroup title="Ocultar botões de ação">
            {(
                [
                    ['Ocultar apps e comandos', 'GameControllerIcon', 'app'],
                    ['Ocultar presente', 'ic_gift', 'gift'],
                    ['Ocultar novo tópico', 'ThreadPlusIcon', 'thread'],
                    ['Ocultar mensagem de voz', 'MicrophoneIcon', 'voice'],
                ] as Array<
                    [name: string, icon: string, key: keyof Settings['hide']]
                >
            ).map(([label, icon, key]) => {
                const setting = withDefaults(
                    api.jsonStorage.use(x => x.hide && key in x.hide),
                )

                return (
                    <TableSwitchRow
                        key={key}
                        icon={
                            <TableRow.Icon source={getAssetIdByName(icon)!} />
                        }
                        label={label}
                        value={setting.hide[key]}
                        onValueChange={(v: boolean) => {
                            api.jsonStorage.set({
                                hide: {
                                    [key]: v,
                                },
                            })
                        }}
                    />
                )
            })}
        </TableRowGroup>
    )
}

function ActionButtonsCollapseBehaviorSetting({ api }: Props) {
    const {
        collapse: { actions: setting },
    } = withDefaults(
        api.jsonStorage.use(x => x.collapse && 'actions' in x.collapse),
    )

    return (
        <TableRadioGroup
            title="Recolhimento dos botões de ação"
            defaultValue={setting}
            onChange={v => {
                api.jsonStorage.set({
                    collapse: {
                        actions: v,
                    },
                })
            }}
        >
            <TableRadioRow label="Recolher ao digitar" value={true} />
            <TableRadioRow
                label="Nunca recolher"
                value={false}
                subLabel="Nunca recolhe os botões de ação, mesmo quando você está digitando ou anexando algo."
            />
        </TableRadioGroup>
    )
}

function SendButtonCollapseBehaviorSetting({ api }: Props) {
    const {
        collapse: { send: setting },
    } = withDefaults(
        api.jsonStorage.use(x => x.collapse && 'send' in x.collapse),
    )

    return (
        <TableRadioGroup
            title="Recolhimento do botão Enviar"
            defaultValue={setting}
            onChange={v => {
                api.jsonStorage.set({
                    collapse: {
                        send: v,
                    },
                })
            }}
        >
            <TableRadioRow label="Nunca recolher" value={false} />
            <TableRadioRow
                label="Recolher quando não houver conteúdo"
                subLabel="Recolhe o botão Enviar quando você não está digitando nem anexando algo."
                value={true}
            />
        </TableRadioGroup>
    )
}
