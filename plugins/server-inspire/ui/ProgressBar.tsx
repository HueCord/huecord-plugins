import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { View } from 'react-native'
import { lazyStyles } from '../styles'

const useStyles = lazyStyles(() =>
    Design.createStyles({
        track: {
            height: 8,
            borderRadius: 4,
            overflow: 'hidden',
            backgroundColor: Tokens.default.colors.BACKGROUND_MOD_NORMAL,
        },
        fill: {
            height: '100%',
            borderRadius: 4,
            backgroundColor: Tokens.default.colors.BACKGROUND_BRAND,
        },
    }),
)

export default function ProgressBar({
    value,
    max,
}: {
    value: number
    max: number
}) {
    const styles = useStyles()
    const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
    return (
        <View style={styles.track}>
            <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
    )
}
