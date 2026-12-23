import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { registry } from './instance'
import { toggled } from './visibility'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'

const { Stack, TableRowGroup, TableSwitchRow, Text } = Design

export interface Settings {
    hidden: string[]
}

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const hidden = storage.use()?.hidden ?? []
    const buttons = useSyncExternalStore(registry.subscribe, registry.all)

    return (
        <ScrollView>
            <Page>
                <Stack spacing={16}>
                    {buttons.length > 0 && (
                        <TableRowGroup title="Mostrar na barra lateral">
                            {buttons.map(({ id, icon, label }) => (
                                <TableSwitchRow
                                    key={id}
                                    icon={
                                        <TableRowAssetIcon
                                            name={
                                                getAssetIdByName(icon)
                                                    ? icon
                                                    : 'AppsIcon'
                                            }
                                        />
                                    }
                                    label={label}
                                    value={!hidden.includes(id)}
                                    onValueChange={shown =>
                                        storage.set(
                                            {
                                                hidden: toggled(
                                                    hidden,
                                                    id,
                                                    shown,
                                                ),
                                            },
                                            true,
                                        )
                                    }
                                />
                            ))}
                        </TableRowGroup>
                    )}
                    <Text variant="text-sm/medium" color="text-muted">
                        {buttons.length
                            ? 'Só aparecem aqui os plugins ligados que têm botão na barra lateral. Ocultar o botão não desliga o plugin.'
                            : 'Nenhum plugin ligado tem botão na barra lateral. Ligue, por exemplo, o AutoQuest, o MiniGerente ou o Rich Presence.'}
                    </Text>
                </Stack>
            </Page>
        </ScrollView>
    )
}
