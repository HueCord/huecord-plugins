import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Stack, TableRowGroup, TableSwitchRow } = Design

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const { colorEffects } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <Stack spacing={24}>
                <TableRowGroup>
                    <TableSwitchRow
                        icon={<TableRowAssetIcon name="PaintPaletteIcon" />}
                        label="Efeitos de cor"
                        subLabel="Deixa o contador amarelo e vermelho conforme você se aproxima do limite."
                        value={colorEffects}
                        onValueChange={colorEffects =>
                            storage.set({ colorEffects })
                        }
                    />
                </TableRowGroup>
            </Stack>
        </Page>
    )
}
