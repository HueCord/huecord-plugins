import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useEffect } from 'react'
import { DefaultSettings, listeners } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { TableRowGroup, TableSwitchRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

interface SettingItem {
    key: keyof Settings
    icon: string
    label: string
    subLabel: string
}

const SETTING_ITEMS: SettingItem[] = [
    {
        key: 'showSettingsButton',
        icon: 'SettingsIcon',
        label: 'Configurações',
        subLabel: 'Mostra o botão Configurações na YouBar.',
    },
    {
        key: 'showDMButton',
        icon: 'ChatIcon',
        label: 'Mensagens diretas',
        subLabel: 'Mostra o botão Mensagens diretas na YouBar.',
    },
    {
        key: 'showFavoritesButton',
        icon: 'StarIcon',
        label: 'Favoritos',
        subLabel: 'Mostra o botão Favoritos na YouBar.',
    },
]

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }

    useEffect(() => {
        return () => {
            for (const rerender of listeners) rerender()
        }
    }, [])

    return (
        <Page>
            <TableRowGroup title="Botões">
                {SETTING_ITEMS.map(({ key, icon, label, subLabel }) => (
                    <TableSwitchRow
                        key={key}
                        icon={<TableRowAssetIcon name={icon} />}
                        label={label}
                        subLabel={subLabel}
                        value={settings[key]}
                        onValueChange={value => {
                            storage.set({ [key]: value })
                        }}
                    />
                ))}
            </TableRowGroup>
        </Page>
    )
}
