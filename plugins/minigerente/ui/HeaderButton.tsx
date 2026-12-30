import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { Stores } from '@huecord/discord/flux'
import { Image, Pressable } from 'react-native'
import { placeOf } from '../menu'
import { lazyStyles } from '../styles'
import { openActionsSheet } from './ActionsSheet'
import type { ChannelLike } from '../menu'

type ChannelStore = { getChannel(id: string): ChannelLike | undefined }

const useStyles = lazyStyles(() =>
    Design.createStyles({
        button: {
            width: 32,
            height: 32,
            marginEnd: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        icon: {
            width: 20,
            height: 20,
            tintColor: Tokens.default.colors.ICON_SUBTLE,
        },
    }),
)

export const channelPlace = (channelId: string) =>
    placeOf(
        (
            Stores.ChannelStore as unknown as ChannelStore | undefined
        )?.getChannel(channelId),
    )

export default function HeaderButton({ channelId }: { channelId: string }) {
    const styles = useStyles()
    const place = channelPlace(channelId)
    if (!place) return null

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="MiniGerente"
            hitSlop={4}
            onPress={() => openActionsSheet(place)}
            style={styles.button}
        >
            <Image source={getAssetIdByName('TrashIcon')} style={styles.icon} />
        </Pressable>
    )
}
