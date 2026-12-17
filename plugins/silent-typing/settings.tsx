import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Stack, TableRadioGroup, TableRadioRow, TableRowGroup, TableSwitchRow } =
    Design

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const { enabled, button } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <Stack spacing={24}>
                <TableRowGroup>
                    <TableSwitchRow
                        icon={<TableRowAssetIcon name="KeyboardIcon" />}
                        label="Digitação silenciosa"
                        subLabel="Oculta dos outros o seu indicador de digitação."
                        value={enabled}
                        onValueChange={enabled => storage.set({ enabled })}
                    />
                </TableRowGroup>
                <TableRadioGroup
                    title="Botão de alternar"
                    defaultValue={button}
                    onChange={(button: Settings['button']) =>
                        storage.set({ button })
                    }
                >
                    <TableRadioRow label="Oculto" value="none" />
                    <TableRadioRow
                        label="Esquerda"
                        subLabel="Ao lado do botão de anexos."
                        value="left"
                    />
                    <TableRadioRow
                        label="Direita"
                        subLabel="Ao lado do botão de emojis."
                        value="right"
                    />
                </TableRadioGroup>
            </Stack>
        </Page>
    )
}
