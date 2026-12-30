import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { View } from 'react-native'
import { lazyStyles } from '../styles'
import type { AccountWarning } from '../block'

const { Card, Stack, Text } = Design

const useStyles = lazyStyles(() =>
    Design.createStyles({
        row: { flexDirection: 'row', gap: 12 },
        stripe: { width: 4, borderRadius: 2 },
        critical: {
            backgroundColor: Tokens.default.colors.TEXT_FEEDBACK_CRITICAL,
        },
        warning: {
            backgroundColor: Tokens.default.colors.TEXT_FEEDBACK_WARNING,
        },
        content: { flex: 1 },
    }),
)

export default function AccountBanner({
    warning,
}: {
    warning: AccountWarning
}) {
    const styles = useStyles()
    return (
        <Card>
            <View style={styles.row}>
                <View
                    style={[
                        styles.stripe,
                        warning.level === 'critical'
                            ? styles.critical
                            : styles.warning,
                    ]}
                />
                <Stack spacing={4} style={styles.content}>
                    <Text
                        variant="text-md/semibold"
                        color={
                            warning.level === 'critical'
                                ? 'text-feedback-critical'
                                : 'text-feedback-warning'
                        }
                    >
                        {warning.title}
                    </Text>
                    <Text variant="text-sm/medium">{warning.text}</Text>
                </Stack>
            </View>
        </Card>
    )
}
