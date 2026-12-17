import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings, ShapePreset } from './shared'

const { Stack, TableRadioGroup, TableRadioRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage, plugin },
}: Props) {
    const { preset } = storage.use() ?? DefaultSettings

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRadioGroup<ShapePreset>
                        title="Estilo da interface"
                        defaultValue={preset}
                        onChange={preset => {
                            storage
                                .set({ preset })
                                .finally(() => plugin.requireReload())
                        }}
                    >
                        <TableRadioRow
                            label="Círculo"
                            subLabel="Totalmente arredondado e circular"
                            value="circle"
                        />
                        <TableRadioRow
                            label="Quadrado"
                            subLabel="Cantos mais retos e quadrados"
                            value="square"
                        />
                    </TableRadioGroup>
                </Stack>
            </ScrollView>
        </Page>
    )
}
