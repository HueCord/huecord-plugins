import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { Image, Pressable, View } from 'react-native'
import { parseGoal } from '../plan'
import { lazyStyles } from '../styles'

const { Card, Stack, Text, TextInput } = Design

const useStyles = lazyStyles(() =>
    Design.createStyles({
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
    }),
)

export default function GoalPicker({
    icon,
    title,
    status,
    unit,
    goals,
    current,
    value,
    disabled,
    custom,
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
    custom?: { label: string; max: number }
    onChange(goal: number): void
}) {
    const styles = useStyles()
    const [typed, setTyped] = useState('')
    const invalid =
        custom !== undefined &&
        typed !== '' &&
        !parseGoal(typed, current, custom.max)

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
                                onPress={() => {
                                    setTyped('')
                                    onChange(selected ? 0 : goal)
                                }}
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
                {custom && (
                    <TextInput
                        size="md"
                        label={custom.label}
                        placeholder="Ex.: 120"
                        value={typed}
                        maxLength={String(custom.max).length}
                        isDisabled={disabled}
                        status={invalid ? 'error' : 'default'}
                        errorMessage={
                            invalid
                                ? `Digite um número maior que ${Math.floor(current).toLocaleString('pt-BR')} e até ${custom.max.toLocaleString('pt-BR')}.`
                                : undefined
                        }
                        onChange={text => {
                            const digits = text.replace(/\D/g, '')
                            setTyped(digits)
                            onChange(parseGoal(digits, current, custom.max))
                        }}
                    />
                )}
            </Stack>
        </Card>
    )
}
