import { getAssetIdByName } from '@huecord/assets'
import { Design } from '@huecord/discord/design'
import { ReactNavigationNative } from '@huecord/externals/react-navigation'
import { FlatList, StyleSheet } from 'react-native'
import { pluginSettings } from '..'
import { RouteNames, Setting } from '../constants'
import { Kinds } from '../utils/kinds'
import { markReloadNeeded, useReloadNeeded } from '../utils/reload'
import { showErrorToast } from '../utils/toasts'
import PluginInfoButton from './PluginInfoButton'
import PluginSettingsButton from './PluginSettingsButton'
import { subLabelOf } from './Previews'
import ReloadButton from './ReloadButton'
import type { EntryKind } from '@huecord/themes-api/store'
import type { ReactNode } from 'react'
import type { GroupRouteParams } from '../types'
import type { Section } from '../utils/kinds'

const { Button, Stack, TableRadioGroup, TableRadioRow, Text } = Design

const ChevronSmallRightIcon = getAssetIdByName('ChevronSmallRightIcon')!

const styles = StyleSheet.create({
    list: {
        gap: 32,
        paddingBottom: 16,
    },
    flex: {
        flex: 1,
    },
    autoWidth: {
        width: 'auto',
    },
})

export interface OptionListProps {
    kind: EntryKind
    sections: Section[]
    empty?: string
    footer?: ReactNode
}

export function OptionList({ kind, sections, empty, footer }: OptionListProps) {
    const reloadNeeded = useReloadNeeded()

    return (
        <FlatList
            contentContainerStyle={styles.list}
            fadingEdgeLength={16}
            data={sections}
            keyExtractor={section => section.key}
            ListHeaderComponent={reloadNeeded ? <ReloadButton /> : null}
            ListFooterComponent={
                <Stack spacing={32}>
                    {Boolean(empty) && (
                        <Text variant="text-sm/medium" color="text-muted">
                            {empty}
                        </Text>
                    )}
                    {footer}
                </Stack>
            }
            renderItem={({ item: section }) => (
                <SectionGroup kind={kind} section={section} />
            )}
        />
    )
}

function SectionGroup({
    kind,
    section,
}: {
    kind: EntryKind
    section: Section
}) {
    const navigation = ReactNavigationNative.useNavigation()
    const { options, total } = section

    return (
        <Stack spacing={12}>
            {Boolean(section.heading) && (
                <Text variant="eyebrow" color="text-muted">
                    {section.heading}
                </Text>
            )}
            {(section.title || section.subtitle) && (
                <SectionHeader section={section} />
            )}
            <TableRadioGroup<string | null>
                value={options.find(option => option.selected)?.key ?? null}
                onChange={key => {
                    const option = options.find(option => option.key === key)
                    if (!option || option.selected) return
                    option
                        .select()
                        .then(
                            Kinds[kind].live ? undefined : markReloadNeeded,
                            showErrorToast,
                        )
                }}
            >
                {options.map(option => (
                    <TableRadioRow
                        key={option.key}
                        value={option.key}
                        label={option.name}
                        subLabel={subLabelOf(kind, option)}
                    />
                ))}
            </TableRadioGroup>
            {total !== undefined && (
                <Button
                    size="md"
                    variant="secondary"
                    icon={ChevronSmallRightIcon}
                    iconPosition="end"
                    text={`Ver ${Kinds[kind].all} ${total} ${Kinds[kind].label}`}
                    onPress={() =>
                        navigation.navigate(
                            RouteNames[Setting.HueCordThemesGroup],
                            {
                                kind,
                                plugin: section.plugin!,
                                group: section.group!,
                                role: section.role,
                            } satisfies GroupRouteParams,
                        )
                    }
                />
            )}
        </Stack>
    )
}

function SectionHeader({ section }: { section: Section }) {
    return (
        <Stack direction="horizontal" spacing={8} align="center">
            <Stack spacing={4} style={styles.flex}>
                {Boolean(section.title) && (
                    <Text variant="heading-xl/bold" color="text-strong">
                        {section.title}
                    </Text>
                )}
                {Boolean(section.subtitle) && (
                    <Text variant="text-md/medium" color="text-muted">
                        {section.subtitle}
                    </Text>
                )}
            </Stack>
            {section.plugin !== undefined && (
                <Stack
                    direction="horizontal"
                    spacing={0}
                    style={styles.autoWidth}
                >
                    {pluginSettings.hasPluginSettings(section.plugin) && (
                        <PluginSettingsButton plugin={section.plugin} />
                    )}
                    <PluginInfoButton plugin={section.plugin} />
                </Stack>
            )}
        </Stack>
    )
}
