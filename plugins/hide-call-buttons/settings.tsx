import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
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
    const settings = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup title="Perfis de usuário">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PhoneCallIcon" />}
                            label="Ocultar botão de chamada"
                            value={settings.upHideVoiceButton}
                            onValueChange={upHideVoiceButton =>
                                storage.set({ upHideVoiceButton })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Cabeçalho da DM">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PhoneCallIcon" />}
                            label="Ocultar botão de chamada"
                            value={settings.dmHideCallButton}
                            onValueChange={dmHideCallButton =>
                                storage.set({ dmHideCallButton })
                            }
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="VideoIcon" />}
                            label="Ocultar botão de chamada de vídeo"
                            value={settings.dmHideVideoButton}
                            onValueChange={dmHideVideoButton =>
                                storage.set({ dmHideVideoButton })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Lista de amigos">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PhoneCallIcon" />}
                            label="Ocultar botão de chamada"
                            value={settings.friendsHideCallButton}
                            onValueChange={friendsHideCallButton =>
                                storage.set({ friendsHideCallButton })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Canais de voz">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="VideoIcon" />}
                            label="Ocultar botão da câmera"
                            value={settings.hideVCVideoButton}
                            onValueChange={hideVCVideoButton =>
                                storage.set({ hideVCVideoButton })
                            }
                        />
                    </TableRowGroup>
                </Stack>
            </ScrollView>
        </Page>
    )
}
