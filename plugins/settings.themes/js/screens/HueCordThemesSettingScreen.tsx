import { getAssetIdByName } from '@huecord/assets'
import { TableRowAssetIcon } from '@huecord/components'
import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ReactNavigationNative } from '@huecord/externals/react-navigation'
import { lookupGeneratedIconComponent } from '@huecord/utils/discord'
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native'
import { pluginSettings, themesInternal } from '..'
import KindCard from '../components/KindCard'
import ReloadButton from '../components/ReloadButton'
import { RouteNames, Setting } from '../constants'
import { Kinds, resetAll, useAnySelected } from '../utils/kinds'
import { markReloadNeeded } from '../utils/reload'
import { showErrorToast } from '../utils/toasts'
import type { EntryKind } from '@huecord/themes-api/store'
import type { LayoutChangeEvent } from 'react-native'
import type { KindRouteParams } from '../types'

const { Button, TableRow, TableRowGroup, Text, Stack } = Design

const DenyIcon = getAssetIdByName('DenyIcon')!
const PuzzlePieceIcon = getAssetIdByName('PuzzlePieceIcon')!

const GRID_GAP = 12

const TILE_MIN_WIDTH = 150

const styles = StyleSheet.create({
    content: {
        paddingBottom: 16,
    },
})

const kinds = Object.keys(Kinds) as EntryKind[]

function columnsFor(width: number, fontScale: number) {
    if (!width) return 2

    const minWidth = TILE_MIN_WIDTH * Math.max(1, fontScale)
    for (const columns of [4, 2])
        if (columns * minWidth + (columns - 1) * GRID_GAP <= width)
            return columns
    return 1
}

function rowsOf(columns: number) {
    return Array.from({ length: Math.ceil(kinds.length / columns) }, (_, i) =>
        kinds.slice(i * columns, (i + 1) * columns),
    )
}

export default function HueCordThemesSettingScreen() {
    const navigation = ReactNavigationNative.useNavigation()
    const anySelected = useAnySelected()
    const { fontScale } = useWindowDimensions()
    const [gridWidth, setGridWidth] = useState(0)
    const columns = columnsFor(gridWidth, fontScale)
    const rows = useMemo(() => rowsOf(columns), [columns])

    return (
        <ScrollView contentContainerStyle={styles.content}>
            <Page spacing={16}>
                <ReloadButton />
                <Stack
                    spacing={GRID_GAP}
                    onLayout={(e: LayoutChangeEvent) =>
                        setGridWidth(e.nativeEvent.layout.width)
                    }
                >
                    {rows.map(row => (
                        <Stack
                            key={row.join()}
                            direction="horizontal"
                            spacing={GRID_GAP}
                        >
                            {row.map(kind => (
                                <KindCard
                                    key={kind}
                                    kind={kind}
                                    onPress={() =>
                                        navigation.navigate(
                                            RouteNames[
                                                Setting.HueCordThemesKind
                                            ],
                                            {
                                                kind,
                                            } satisfies KindRouteParams,
                                        )
                                    }
                                />
                            ))}
                        </Stack>
                    ))}
                </Stack>
                <Text variant="text-sm/medium" color="text-muted">
                    Os plugins de tema oferecem cores, fontes, ícones e emojis.
                    As fontes e os emojis são aplicados depois de recarregar.
                </Text>
                <Stack spacing={8}>
                    {Boolean(pluginSettings.PluginsPage) && (
                        <Button
                            variant="secondary"
                            size="lg"
                            icon={PuzzlePieceIcon}
                            text="Gerenciar plugins de tema"
                            onPress={() =>
                                navigation.navigate(
                                    RouteNames[Setting.HueCordThemesPlugins],
                                )
                            }
                        />
                    )}
                    <Button
                        variant="secondary"
                        size="lg"
                        icon={DenyIcon}
                        text="Redefinir"
                        disabled={!anySelected}
                        onPress={() =>
                            resetAll().then(needsReload => {
                                if (needsReload) markReloadNeeded()
                            }, showErrorToast)
                        }
                    />
                </Stack>
                <TableRowGroup>
                    <TableRow
                        variant="danger"
                        icon={
                            <TableRowAssetIcon
                                variant="danger"
                                IconComponent={
                                    lookupGeneratedIconComponent(
                                        'HandRequestDenyIcon',
                                    )!
                                }
                            />
                        }
                        label="Desativar todos os recursos de temas"
                        subLabel="Você pode reativar os temas depois na página de plugins"
                        onPress={() => themesInternal.plugin.disable()}
                    />
                </TableRowGroup>
            </Page>
        </ScrollView>
    )
}
