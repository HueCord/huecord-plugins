import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings, Groups } from './targets'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './targets'

const { Stack, TableRowGroup, TableSwitchRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup title="Esconder">
                        {(Object.keys(Groups) as (keyof Settings)[]).map(
                            group => (
                                <TableSwitchRow
                                    key={group}
                                    icon={
                                        <TableRowAssetIcon
                                            name={Groups[group].icon}
                                        />
                                    }
                                    label={Groups[group].label}
                                    subLabel={Groups[group].description}
                                    value={settings[group]}
                                    onValueChange={value =>
                                        storage.set({ [group]: value })
                                    }
                                />
                            ),
                        )}
                    </TableRowGroup>
                </Stack>
            </ScrollView>
        </Page>
    )
}
