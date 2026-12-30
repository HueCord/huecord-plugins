import { Design } from '@huecord/discord/design'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { estimateProgress, percentText, remainingText } from '../estimate'
import { lazyStyles } from '../styles'
import ProgressBar from './ProgressBar'
import type { RunningQuest } from '../controller'
import type { Quest } from '../quests'

const { Stack, Text } = Design

const TickMs = 1000

const useStyles = lazyStyles(() =>
    Design.createStyles({
        row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    }),
)

function useNow(active: boolean) {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        if (!active) return
        const timer = setInterval(() => setNow(Date.now()), TickMs)
        return () => clearInterval(timer)
    }, [active])
    return now
}

export default function LiveProgress({
    quest,
    running,
    hint,
}: {
    quest: Quest
    running: RunningQuest | null
    hint: string | null
}) {
    const styles = useStyles()
    const now = useNow(running !== null)
    const { target, kind } = quest
    const value = running
        ? estimateProgress({ ...running, target, kind }, now)
        : quest.progress

    return (
        <Stack spacing={6}>
            <ProgressBar value={value} max={target} />
            <View style={styles.row}>
                <Text variant="text-sm/bold" tabularNumbers>
                    {percentText(value, target)}
                </Text>
                <Text
                    variant="text-sm/medium"
                    color="text-muted"
                    tabularNumbers
                >
                    {remainingText(value, target)}
                </Text>
            </View>
            {hint && (
                <Text variant="text-xs/medium" color="text-muted">
                    {hint}
                </Text>
            )}
        </Stack>
    )
}
