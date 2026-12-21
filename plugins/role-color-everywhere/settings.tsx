import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { TableRowGroup, TableSwitchRow } = Design

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

interface Toggle {
    key: keyof Settings
    icon: string
    label: string
    subLabel: string
}

const Toggles: Toggle[] = [
    {
        key: 'mentions',
        icon: 'AtIcon',
        label: 'Menções nas mensagens',
        subLabel:
            'Pinta as @menções com a cor do cargo da pessoa, inclusive nas respostas.',
    },
    {
        key: 'typing',
        icon: 'KeyboardIcon',
        label: 'Quem está digitando',
        subLabel: 'Pinta os nomes no aviso de quem está digitando.',
    },
    {
        key: 'voice',
        icon: 'PhoneCallIcon',
        label: 'Canais de voz',
        subLabel: 'Pinta os nomes de quem está nos canais de voz.',
    },
    {
        key: 'reactions',
        icon: 'ReactionIcon',
        label: 'Lista de reações',
        subLabel: 'Pinta os nomes na lista de quem reagiu a uma mensagem.',
    },
]

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const settings = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <TableRowGroup title="Onde mostrar a cor do cargo">
                {Toggles.map(({ key, icon, label, subLabel }) => (
                    <TableSwitchRow
                        key={key}
                        icon={<TableRowAssetIcon name={icon} />}
                        label={label}
                        subLabel={subLabel}
                        value={settings[key]}
                        onValueChange={value => storage.set({ [key]: value })}
                    />
                ))}
            </TableRowGroup>
        </Page>
    )
}
