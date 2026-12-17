import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { useLayoutEffect } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import ReloadButton from '../components/ReloadButton'
import { RouteNames, Setting } from '../constants'
import { useFontFamilies } from '../utils/fonts'
import {
    FontRoleLabels,
    FontRolePlurals,
    FontRoles,
    useFontRolePickNames,
} from '../utils/kinds'
import type { FontRole } from '@huecord/themes-api/types'
import type { FontFamilyRouteParams, KindRouteParams } from '../types'

const { TableRow, TableRowGroup, Text } = Design

const styles = StyleSheet.create({
    content: {
        paddingBottom: 16,
    },
})

const Sections: (FontRole | undefined)[] = [...FontRoles, undefined]

interface Props {
    navigation: {
        setOptions(options: object): void
        navigate(route: string, params: object): void
    }
}

export default function HueCordThemesFontFamiliesSettingScreen({
    navigation,
}: Props) {
    const families = useFontFamilies()
    const rolePicks = useFontRolePickNames()

    useLayoutEffect(() => {
        navigation.setOptions({ title: 'Fontes individuais' })
    }, [navigation])

    return (
        <ScrollView contentContainerStyle={styles.content}>
            <Page>
                <ReloadButton />
                <Text variant="text-sm/medium" color="text-muted">
                    Escolha separadamente as fontes sem serifa e monoespaçadas,
                    ou cada fonte que o Discord usa, de qualquer pacote de
                    fontes. Só aparecem as fontes que algum pacote oferece. As
                    fontes são aplicadas depois de recarregar.
                </Text>
                {Sections.map(role => {
                    const entries = families.get(role) ?? []
                    if (!role && !entries.length) return null

                    return (
                        <TableRowGroup
                            key={role ?? 'other'}
                            title={role ? FontRoleLabels[role] : 'Outras'}
                        >
                            {role && !entries.length && (
                                <TableRow
                                    label={`Não há fontes ${FontRolePlurals[role]} instaladas`}
                                    subLabel={`Instale um pacote com fontes ${FontRolePlurals[role]} para escolhê-las aqui. Até lá, as do Discord são usadas.`}
                                    disabled
                                />
                            )}
                            {role && entries.length > 0 && (
                                <TableRow
                                    label={`Todas as fontes ${FontRolePlurals[role]}`}
                                    subLabel={rolePicks[role]}
                                    arrow
                                    onPress={() =>
                                        navigation.navigate(
                                            RouteNames[
                                                Setting.HueCordThemesKind
                                            ],
                                            {
                                                kind: 'fontPacks',
                                                role,
                                            } satisfies KindRouteParams,
                                        )
                                    }
                                />
                            )}
                            {entries.map(({ family, packName }) => (
                                <TableRow
                                    key={family}
                                    label={family}
                                    subLabel={packName ?? 'Discord'}
                                    arrow
                                    onPress={() =>
                                        navigation.navigate(
                                            RouteNames[
                                                Setting.HueCordThemesFontFamily
                                            ],
                                            {
                                                family,
                                            } satisfies FontFamilyRouteParams,
                                        )
                                    }
                                />
                            ))}
                        </TableRowGroup>
                    )
                })}
            </Page>
        </ScrollView>
    )
}
