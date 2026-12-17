import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings } from '.'
import { getThemes, themesOfType } from './themes'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from '.'
import type { ThemeName } from './themes'

const { Stack, TableRadioGroup, TableRadioRow, TableRowGroup, TableSwitchRow } =
    Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

const Groups = [
    ['dark', 'Tema escuro'],
    ['light', 'Tema claro'],
] as const

export default function SettingsComponent({ api: { jsonStorage } }: Props) {
    const settings: Partial<Settings> = jsonStorage.use() ?? DefaultSettings

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup>
                        <TableSwitchRow
                            label="Abrir ao tocar"
                            subLabel="Toque em um bloco de código para vê-lo por inteiro e selecionar o texto."
                            value={
                                settings.openOnTap ?? DefaultSettings.openOnTap
                            }
                            onValueChange={openOnTap =>
                                jsonStorage.set({ openOnTap })
                            }
                        />
                    </TableRowGroup>
                    {Groups.map(([type, title]) => (
                        <TableRadioGroup<ThemeName>
                            key={type}
                            title={title}
                            defaultValue={
                                settings[type] ?? DefaultSettings[type]
                            }
                            onChange={theme =>
                                jsonStorage.set({ [type]: theme })
                            }
                        >
                            {themesOfType(type).map(name => (
                                <TableRadioRow
                                    key={name}
                                    label={getThemes()[name]!.label}
                                    value={name}
                                />
                            ))}
                        </TableRadioGroup>
                    ))}
                </Stack>
            </ScrollView>
        </Page>
    )
}
