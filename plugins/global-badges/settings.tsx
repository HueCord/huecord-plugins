import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { Linking, ScrollView } from 'react-native'
import { DefaultSettings, Providers } from './badges'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { ModStyle, Settings } from './badges'

const {
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    TableRadioGroup,
    TableRadioRow,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = storage.use() ?? DefaultSettings

    return (
        <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 24 }}
        >
            <Page>
                <TableRowGroup>
                    <TableRow
                        label="Obter uma insígnia do BadgeVault"
                        onPress={() =>
                            Linking.openURL('https://discord.gg/eTvYv95PCG')
                        }
                    />
                    <TableSwitchRow
                        label="Mostrar todas as insígnias nos perfis"
                        subLabel="Exibe todas as insígnias em vez de só as seis primeiras."
                        value={settings.showAll ?? false}
                        onValueChange={showAll => storage.set({ showAll })}
                    />
                    <TableSwitchRow
                        label="Mostrar insígnias personalizadas primeiro"
                        value={settings.left ?? false}
                        onValueChange={left => storage.set({ left })}
                    />
                    <TableSwitchRow
                        label="Atualizar insígnias em conexões limitadas"
                        value={settings.updateOnMetered ?? false}
                        onValueChange={updateOnMetered =>
                            storage.set({ updateOnMetered })
                        }
                    />
                </TableRowGroup>
                <TableRadioGroup
                    title="Nomes dos clientes"
                    defaultValue={settings.showModStyle ?? 'none'}
                    onChange={(showModStyle: ModStyle) =>
                        storage.set({ showModStyle })
                    }
                >
                    <TableRadioRow
                        value="none"
                        label="Ocultar nomes dos clientes"
                    />
                    <TableRadioRow
                        value="prefix"
                        label="Mostrar antes do nome da insígnia"
                    />
                    <TableRadioRow
                        value="suffix"
                        label="Mostrar depois do nome da insígnia"
                    />
                </TableRadioGroup>
                <TableRowGroup title="Provedores de insígnias">
                    {Object.entries(Providers).map(([provider, label]) => (
                        <TableSwitchRow
                            key={provider}
                            label={label}
                            value={
                                settings.providers?.[
                                    provider as keyof typeof Providers
                                ] ?? true
                            }
                            onValueChange={enabled =>
                                storage.set({
                                    providers: { [provider]: enabled },
                                })
                            }
                        />
                    ))}
                </TableRowGroup>
            </Page>
        </ScrollView>
    )
}
