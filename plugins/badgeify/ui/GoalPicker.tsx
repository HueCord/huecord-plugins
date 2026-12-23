import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { Image, Pressable, View } from 'react-native'

const { Card, Stack, Text } = Design

const useStyles = Design.createStyles({
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    texts: { flex: 1 },
    icon: {
        width: 24,
        height: 24,
        tintColor: Tokens.default.colors.TEXT_BRAND,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
    },
    selected: { backgroundColor: Tokens.default.colors.BACKGROUND_BRAND },
    selectedText: { color: '#FFFFFF' },
    reached: { opacity: 0.4 },
})

export default function GoalPicker({
    icon,
    title,
    status,
    unit,
    goals,
    current,
    value,
    disabled,
    onChange,
}: {
    icon: string
    title: string
    status: string
    unit: string
    goals: number[]
    current: number
    value: number
    disabled: boolean
    onChange(goal: number): void
}) {
    const styles = useStyles()

    return (
        <Card>
            <Stack spacing={12}>
                <View style={styles.header}>
                    <Image
                        source={getAssetIdByName(icon)}
                        style={styles.icon}
                    />
                    <View style={styles.texts}>
                        <Text variant="heading-md/semibold">{title}</Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            {status}
                        </Text>
                    </View>
                </View>
                <View style={styles.chips}>
                    {goals.map(goal => {
                        const reached = goal <= current
                        const selected = goal === value && !reached
                        return (
                            <Pressable
                                key={goal}
                                accessibilityRole="button"
                                accessibilityState={{
                                    selected,
                                    disabled: disabled || reached,
                                }}
                                disabled={disabled || reached}
                                onPress={() => onChange(selected ? 0 : goal)}
                                style={[
                                    styles.chip,
                                    selected && styles.selected,
                                    (disabled || reached) && styles.reached,
                                ]}
                            >
                                <Text
                                    variant="text-sm/semibold"
                                    style={selected && styles.selectedText}
                                >
                                    {goal.toLocaleString('pt-BR')} {unit}
                                </Text>
                            </Pressable>
                        )
                    })}
                </View>
            </Stack>
        </Card>
    )
}
