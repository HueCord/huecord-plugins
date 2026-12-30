import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView, StyleSheet, View } from 'react-native'
import { ChannelListAppearance, DataSource, withDefaults } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const {
    Slider,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>
type Storage = Props['api']['jsonStorage']

const MAX_AVATARS = 10

const styles = StyleSheet.create({
    slider: {
        paddingBlockEnd: 24,
    },
})

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <AvatarSourceSetting storage={storage} />
                    <NameSourceSetting storage={storage} />
                    <ChannelListAppearanceSettings storage={storage} />
                </Stack>
            </ScrollView>
        </Page>
    )
}

function AvatarSourceSetting({ storage }: { storage: Storage }) {
    const { avatar } = withDefaults(storage.use(x => 'avatar' in x))

    return (
        <TableRadioGroup<DataSource | false>
            title="Avatares"
            defaultValue={avatar}
            onChange={avatar => storage.set({ avatar })}
        >
            <TableRadioRow label="Não mostrar avatares" value={false} />
            <TableRadioRow label="Mostrar avatares" value={DataSource.Global} />
            <TableRadioRow
                label="Preferir avatares do servidor"
                value={DataSource.Guild}
            />
        </TableRadioGroup>
    )
}

function NameSourceSetting({ storage }: { storage: Storage }) {
    const { name } = withDefaults(storage.use(x => 'name' in x))

    return (
        <TableRadioGroup<DataSource | false>
            title="Nomes"
            defaultValue={name}
            onChange={name => storage.set({ name })}
        >
            <TableRadioRow label="Não mostrar nomes" value={false} />
            <TableRadioRow
                label="Preferir nomes de usuário"
                value={DataSource.Username}
            />
            <TableRadioRow
                label="Preferir nomes exibidos"
                value={DataSource.Global}
            />
            <TableRadioRow label="Preferir apelidos" value={DataSource.Guild} />
        </TableRadioGroup>
    )
}

function ChannelListAppearanceSettings({ storage }: { storage: Storage }) {
    const { appearance, maxAvatars } = withDefaults(
        storage.use(x => 'channel' in x),
    ).channel

    const has = (flag: number) => (appearance & flag) !== 0
    const toggle = (flag: number, enabled: boolean) =>
        storage.set({
            channel: {
                appearance: enabled ? appearance | flag : appearance & ~flag,
            },
        })

    return (
        <TableRowGroup
            title="Lista de canais"
            description="Mostra indicadores de digitação na lista de canais."
            hasIcons
        >
            <TableSwitchRow
                icon={<TableRowAssetIcon name="MoreHorizontalIcon" />}
                label="Mostrar reticências"
                subLabel="Mostra o indicador de digitação de três pontos."
                value={has(ChannelListAppearance.Ellipsis)}
                onValueChange={enabled =>
                    toggle(ChannelListAppearance.Ellipsis, enabled)
                }
            />
            <TableSwitchRow
                icon={<TableRowAssetIcon name="UserCircleIcon" />}
                label="Mostrar avatares"
                subLabel="Mostra os avatares de quem está digitando."
                value={has(ChannelListAppearance.Avatars)}
                onValueChange={enabled =>
                    toggle(ChannelListAppearance.Avatars, enabled)
                }
            />
            {has(ChannelListAppearance.Avatars) && (
                <TableRow
                    icon={<TableRowAssetIcon name="GroupIcon" />}
                    label="Máximo de avatares"
                    trailing={
                        <Text variant="text-sm/medium" color="text-muted">
                            {maxAvatars}
                        </Text>
                    }
                    subLabel={
                        <View style={styles.slider}>
                            <Slider
                                step={1}
                                minimumValue={1}
                                maximumValue={MAX_AVATARS}
                                value={maxAvatars}
                                onValueChange={maxAvatars =>
                                    storage.set({ channel: { maxAvatars } })
                                }
                            />
                        </View>
                    }
                />
            )}
            <TableSwitchRow
                icon={<TableRowAssetIcon name="BellSlashIcon" />}
                label="Incluir canais silenciados"
                subLabel="Mostra indicadores de digitação em canais silenciados."
                value={has(ChannelListAppearance.IncludeMuted)}
                onValueChange={enabled =>
                    toggle(ChannelListAppearance.IncludeMuted, enabled)
                }
            />
        </TableRowGroup>
    )
}
