import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useEffect, useReducer, useRef } from 'react'
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native'
import { instance } from '../instance'
import { lazyStyles } from '../styles'
import { percentOf, progressText } from '../text'
import ProgressBar from './ProgressBar'
import type { Task } from '../tasks'

const { Text } = Design

const HeaderHeight = 64
const EnterMs = 220
const Slide = -16

const useStyles = lazyStyles(() =>
    Design.createStyles({
        layer: {
            position: 'absolute',
            left: 12,
            right: 12,
            alignItems: 'center',
        },
        card: {
            width: '100%',
            maxWidth: 420,
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: Tokens.default.colors.BORDER_SUBTLE,
            backgroundColor: Tokens.default.colors.BACKGROUND_SURFACE_HIGH,
            elevation: 8,
        },
        row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
        texts: { flex: 1 },
        icon: {
            width: 18,
            height: 18,
            tintColor: Tokens.default.colors.ICON_SUBTLE,
        },
        button: {
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
        },
        disabled: { opacity: 0.4 },
    }),
)

function RoundButton({
    icon,
    label,
    disabled = false,
    onPress,
}: {
    icon: string
    label: string
    disabled?: boolean
    onPress(): void
}) {
    const styles = useStyles()
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={disabled}
            hitSlop={6}
            onPress={onPress}
            style={[styles.button, disabled && styles.disabled]}
        >
            <Image source={getAssetIdByName(icon)} style={styles.icon} />
        </Pressable>
    )
}

function WidgetCard({ task, top }: { task: Task; top: number }) {
    const styles = useStyles()
    const enter = useRef(new Animated.Value(0)).current
    const { info, job } = task
    const percent = percentOf(task)

    useEffect(() => {
        Animated.timing(enter, {
            toValue: 1,
            duration: EnterMs,
            useNativeDriver: true,
        }).start()
    }, [enter])

    return (
        <View pointerEvents="box-none" style={[styles.layer, { top }]}>
            <Animated.View
                style={[
                    styles.card,
                    {
                        opacity: enter,
                        transform: [
                            {
                                translateY: enter.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [Slide, 0],
                                }),
                            },
                        ],
                    },
                ]}
            >
                <View style={styles.row}>
                    <View style={styles.texts}>
                        <Text variant="text-sm/bold" lineClamp={1}>
                            {percent === null
                                ? info.title
                                : `${info.title} · ${percent}%`}
                        </Text>
                        <Text
                            variant="text-xs/medium"
                            color="text-muted"
                            lineClamp={1}
                            tabularNumbers
                        >
                            {progressText(task)}
                        </Text>
                    </View>
                    <RoundButton
                        icon="StopIcon"
                        label="Parar"
                        disabled={job.stopped}
                        onPress={() => instance.tasks?.stop()}
                    />
                    <RoundButton
                        icon="EyeSlashIcon"
                        label="Ocultar o progresso"
                        onPress={() => instance.widget?.hide()}
                    />
                </View>
                {job.total !== null && (
                    <ProgressBar value={job.done} max={job.total} />
                )}
            </Animated.View>
        </View>
    )
}

export default function ProgressWidget({ top = 0 }: { top?: number }) {
    const [, refresh] = useReducer((count: number) => count + 1, 0)
    const widget = instance.widget

    useEffect(() => widget?.subscribe(refresh), [widget])

    const task = widget?.visible()
    if (!task) return null

    return (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            <WidgetCard task={task} top={top + HeaderHeight} />
        </View>
    )
}
