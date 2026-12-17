import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { shortDate } from '../catalog'
import { taskLabel } from '../quests'
import ProgressBar from './ProgressBar'
import type { CatalogEntry } from '../catalog'

const { Button, Card, Stack, Text } = Design

const BannerHeight = 112

const useStyles = Design.createStyles({
    card: { padding: 0, overflow: 'hidden' },
    banner: { height: BannerHeight, width: '100%' },
    bannerFallback: { height: BannerHeight / 2, width: '100%' },
    body: { padding: 14, gap: 10 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    icon: {
        width: 36,
        height: 36,
        borderRadius: 8,
        backgroundColor: Tokens.default.colors.BACKGROUND_MOD_NORMAL,
    },
    titles: { flex: 1, gap: 2 },
    dimmed: { opacity: 0.6 },
})

const StatusLine: Partial<Record<CatalogEntry['status'], [string, string]>> = {
    completed: [
        'Concluída! Resgate o prêmio em Missões, no Discord',
        'text-feedback-positive',
    ],
    claimed: ['Prêmio resgatado', 'text-muted'],
}

interface Props {
    entry: CatalogEntry
    running?: { progress: number } | null
    disabled?: boolean
    onStart?(): void
    onCancel?(): void
}

export default function QuestCard({
    entry,
    running,
    disabled,
    onStart,
    onCancel,
}: Props) {
    const styles = useStyles()
    const [bannerFailed, setBannerFailed] = useState(false)
    const [iconFailed, setIconFailed] = useState(false)
    const { quest } = entry
    const progress = running?.progress ?? quest?.progress ?? 0
    const finished = entry.status === 'completed' || entry.status === 'claimed'
    const dimmed = entry.status === 'unavailable' || entry.status === 'claimed'
    const status = StatusLine[entry.status]

    const details = [
        quest ? taskLabel(quest.taskType, quest.target) : null,
        entry.reward,
        !finished && entry.status !== 'unavailable' && entry.expiresAt
            ? `até ${shortDate(entry.expiresAt)}`
            : null,
    ].filter(Boolean)

    return (
        <Card style={[styles.card, dimmed && styles.dimmed]}>
            {entry.heroUrl && !bannerFailed ? (
                <Image
                    source={{ uri: entry.heroUrl }}
                    style={[
                        styles.banner,
                        entry.colors && { backgroundColor: entry.colors[0] },
                    ]}
                    resizeMode="cover"
                    onError={() => setBannerFailed(true)}
                />
            ) : (
                entry.colors && (
                    <View
                        style={[
                            styles.bannerFallback,
                            { backgroundColor: entry.colors[0] },
                        ]}
                    />
                )
            )}
            <View style={styles.body}>
                <View style={styles.header}>
                    {entry.iconUrl && !iconFailed ? (
                        <Image
                            source={{ uri: entry.iconUrl }}
                            style={styles.icon}
                            onError={() => setIconFailed(true)}
                        />
                    ) : (
                        <View style={styles.icon} />
                    )}
                    <View style={styles.titles}>
                        <Text variant="text-md/semibold" lineClamp={2}>
                            {entry.name}
                        </Text>
                        {entry.game && entry.game !== entry.name && (
                            <Text
                                variant="text-xs/medium"
                                color="text-muted"
                                lineClamp={1}
                            >
                                {entry.game}
                            </Text>
                        )}
                    </View>
                </View>

                <Text variant="text-sm/medium" color="text-muted">
                    {details.join(' · ')}
                </Text>

                {quest && !finished && (running || progress > 0) && (
                    <Stack spacing={4}>
                        <ProgressBar value={progress} max={quest.target} />
                        <Text variant="text-xs/medium" color="text-muted">
                            {Math.min(
                                100,
                                Math.floor(
                                    (progress / Math.max(1, quest.target)) *
                                        100,
                                ),
                            )}
                            %{running ? ' · mantenha o HueCord aberto' : ''}
                        </Text>
                    </Stack>
                )}

                {status && (
                    <Text variant="text-sm/semibold" color={status[1]}>
                        {status[0]}
                    </Text>
                )}
                {entry.reason && (
                    <Text variant="text-sm/medium" color="text-muted">
                        {entry.reason}
                    </Text>
                )}

                {running ? (
                    <Button
                        text="Cancelar"
                        variant="destructive"
                        size="sm"
                        onPress={onCancel}
                    />
                ) : (
                    quest &&
                    !finished &&
                    onStart && (
                        <Button
                            text={progress > 0 ? 'Continuar' : 'Fazer'}
                            variant="primary"
                            size="sm"
                            icon={getAssetIdByName('PlayIcon')}
                            disabled={disabled}
                            onPress={onStart}
                        />
                    )
                )}
            </View>
        </Card>
    )
}
