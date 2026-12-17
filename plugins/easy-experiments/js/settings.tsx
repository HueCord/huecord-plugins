import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ReactNative } from '@huecord/react'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { PluginSettings } from './shared'

const { Stack, TableRowGroup, TableSwitchRow } = Design
const { Platform } = ReactNative

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: PluginSettings }>
>

export default function Settings({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const {
        accountSwitcher,
        accountSwitcherNotifs,
        animatedKeyboard,
        fastimage,
        reactCompiler,
    } = {
        ...DefaultSettings,
        ...storage.use(),
    }

    return (
        <Page>
            <Stack spacing={24}>
                <TableRowGroup title="Troca de contas">
                    <TableSwitchRow
                        icon={<TableRowAssetIcon name="UserPlusIcon" />}
                        label="Troca de contas"
                        subLabel="Abre a troca de contas na aba Você"
                        value={accountSwitcher}
                        onValueChange={(enabled: boolean) =>
                            storage.set({ accountSwitcher: enabled })
                        }
                    />
                    <TableSwitchRow
                        icon={<TableRowAssetIcon name="BellIcon" />}
                        label="Notificações da troca de contas"
                        subLabel="Notificações das outras contas"
                        value={accountSwitcherNotifs}
                        onValueChange={(enabled: boolean) =>
                            storage.set({ accountSwitcherNotifs: enabled })
                        }
                    />
                </TableRowGroup>

                {Platform.OS === 'android' ? (
                    <TableRowGroup title="Teclado animado">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="KeyboardIcon" />}
                            label="Animações do teclado"
                            subLabel="Ativa a animação de deslizar para cima e para baixo ao abrir o teclado, como no iOS (é preciso reiniciar para ter efeito)"
                            value={animatedKeyboard}
                            onValueChange={(enabled: boolean) =>
                                storage.set({ animatedKeyboard: enabled })
                            }
                        />
                    </TableRowGroup>
                ) : (
                    <></>
                )}

                <TableRowGroup title="Desempenho">
                    {Platform.OS === 'android' ? (
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="ImageSparkleIcon" />}
                            label="FastImage"
                            subLabel="Ativa o FastImage para carregar imagens mais rápido"
                            value={fastimage}
                            onValueChange={(enabled: boolean) =>
                                storage.set({ fastimage: enabled })
                            }
                        />
                    ) : (
                        <></>
                    )}
                    <TableSwitchRow
                        icon={<TableRowAssetIcon name="WrenchIcon" />}
                        label="React Compiler"
                        subLabel="Ativa o React Compiler para melhorar o desempenho"
                        value={reactCompiler}
                        onValueChange={(enabled: boolean) =>
                            storage.set({ reactCompiler: enabled })
                        }
                    />
                </TableRowGroup>
            </Stack>
        </Page>
    )
}
