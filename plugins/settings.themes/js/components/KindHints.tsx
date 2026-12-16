import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useMemo } from 'react'
import { Image, StyleSheet } from 'react-native'
import { themesInternal } from '..'
import { BoldFontFamilies } from './Previews'
import type { ActiveOption } from '../utils/kinds'

const {
    store: { previewFontFamilyOf, previewIconsOf },
} = themesInternal

const { Stack, createStyles } = Design

const DiscordIcons = [
    'HomeIcon',
    'ChatIcon',
    'BellIcon',
    'FriendsIcon',
    'SettingsIcon',
].map(name => getAssetIdByName(name)!)

export const HintCount = 5

const IconSize = 20

const styles = StyleSheet.create({
    row: {
        flexWrap: 'wrap',
    },
})

const useHintStyles = createStyles({
    icon: {
        width: IconSize,
        height: IconSize,
        tintColor: Tokens.default.colors.ICON_DEFAULT,
    },
})

export function IconHints({ source }: { source?: ActiveOption['source'] }) {
    const hintStyles = useHintStyles()
    const { plugin, group, id } = source ?? {}
    const icons = useMemo(() => {
        if (!plugin) return DiscordIcons

        try {
            return previewIconsOf(plugin, group!, id!, HintCount).map(
                ([, path]) => ({
                    uri: `file://${path}`,
                }),
            )
        } catch {
            return []
        }
    }, [plugin, group, id])

    return (
        <Stack direction="horizontal" spacing={4} style={styles.row}>
            {icons.map((icon, index) => (
                <Image key={index} source={icon} style={hintStyles.icon} />
            ))}
        </Stack>
    )
}

export function useHintFontFamily(source?: ActiveOption['source']) {
    const { plugin, group, id } = source ?? {}

    return useMemo(() => {
        if (!plugin) return

        try {
            return (
                previewFontFamilyOf(plugin, group!, id!, BoldFontFamilies) ??
                previewFontFamilyOf(plugin, group!, id!)
            )
        } catch {}
    }, [plugin, group, id])
}
