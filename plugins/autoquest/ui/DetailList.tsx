import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { Image, View } from 'react-native'
import { lazyStyles } from '../styles'
import type { QuestDetail } from '../details'

const { Text } = Design

const useStyles = lazyStyles(() =>
    Design.createStyles({
        panel: {
            borderRadius: 12,
            overflow: 'hidden',
            backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
        },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 12,
            paddingVertical: 9,
        },
        divider: {
            borderTopWidth: 1,
            borderTopColor: Tokens.default.colors.BORDER_SUBTLE,
        },
        icon: {
            width: 18,
            height: 18,
            tintColor: Tokens.default.colors.ICON_SUBTLE,
        },
        label: { width: 88 },
        value: { flex: 1, textAlign: 'right' },
    }),
)

export default function DetailList({ details }: { details: QuestDetail[] }) {
    const styles = useStyles()

    return (
        <View style={styles.panel}>
            {details.map(({ key, icon, label, value }, index) => (
                <View
                    key={key}
                    style={[styles.row, index > 0 && styles.divider]}
                    accessible
                    accessibilityLabel={`${label}: ${value}`}
                >
                    <Image
                        source={getAssetIdByName(icon)}
                        style={styles.icon}
                        resizeMode="contain"
                    />
                    <Text
                        variant="text-sm/medium"
                        color="text-muted"
                        style={styles.label}
                    >
                        {label}
                    </Text>
                    <Text
                        variant="text-sm/semibold"
                        style={styles.value}
                        lineClamp={2}
                    >
                        {value}
                    </Text>
                </View>
            ))}
        </View>
    )
}
