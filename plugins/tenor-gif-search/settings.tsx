import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { DefaultGridQuality, GridQualities } from '.'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { GridQuality, Settings } from '.'

const { TableRadioGroup, TableRadioRow } = Design

const GridQualityRows: Record<
    GridQuality,
    { label: string; subLabel: string }
> = {
    gif: {
        label: 'Alta',
        subLabel: 'GIFs em tamanho original. Usa mais dados.',
    },
    tinygif: {
        label: 'Média',
        subLabel: 'GIFs menores. Recomendado.',
    },
    nanogif: {
        label: 'Baixa',
        subLabel: 'GIFs bem pequenos. Usa menos dados.',
    },
}

type SettingsComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingsComponentProps) {
    const { gridQuality } = storage.use() ?? {}

    return (
        <Page>
            <TableRadioGroup
                title="Qualidade dos GIFs"
                defaultValue={gridQuality ?? DefaultGridQuality}
                onChange={(gridQuality: GridQuality) =>
                    storage.set({ gridQuality })
                }
            >
                {GridQualities.map(quality => (
                    <TableRadioRow
                        key={quality}
                        value={quality}
                        {...GridQualityRows[quality]}
                    />
                ))}
            </TableRadioGroup>
        </Page>
    )
}
