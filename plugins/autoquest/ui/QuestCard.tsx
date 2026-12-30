import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { questDetails } from '../details'
import { lazyStyles } from '../styles'
import { shortDate } from '../time'
import DetailList from './DetailList'
import LiveProgress from './LiveProgress'
import type { RunningQuest } from '../controller'
import type { Quest } from '../quests'

const { Button, Card, Stack, Text } = Design

const BannerHeight = 112

const useStyles = lazyStyles(() =>
    Design.createStyles({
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
    }),
)

const BothConsolesHint =
    'Precisa jogar de verdade no Xbox ou no PlayStation, com a conta do console conectada ao Discord.'

const ConsoleHint: Record<string, string> = {
    PLAY_ON_XBOX:
        'Precisa jogar de verdade no Xbox, com a conta do Xbox conectada ao Discord.',
    PLAY_ON_PLAYSTATION:
        'Precisa jogar de verdade no PlayStation, com a conta da PSN conectada ao Discord.',
}

interface Props {
    quest: Quest
    running: RunningQuest | null
    disabled: boolean
    claiming: boolean
    waiting: string | null
    onStart(): void
    onCancel(): void
    onClaim(): void
}

export default function QuestCard({
    quest,
    running,
    disabled,
    claiming,
    waiting,
    onStart,
    onCancel,
    onClaim,
}: Props) {
    const styles = useStyles()
    const [bannerFailed, setBannerFailed] = useState(false)
    const [iconFailed, setIconFailed] = useState(false)
    const progress = running?.progress ?? quest.progress
    const finished = quest.status === 'completed'

    const runningText = running
        ? quest.kind === 'console'
            ? 'Jogue no console; o progresso aparece aqui'
            : 'Mantenha o HueCord aberto'
        : null

    return (
        <Card style={styles.card}>
            {quest.heroUrl && !bannerFailed ? (
                <Image
                    source={{ uri: quest.heroUrl }}
                    style={[
                        styles.banner,
                        quest.colors && { backgroundColor: quest.colors[0] },
                    ]}
                    resizeMode="cover"
                    onError={() => setBannerFailed(true)}
                />
            ) : (
                quest.colors && (
                    <View
                        style={[
                            styles.bannerFallback,
                            { backgroundColor: quest.colors[0] },
                        ]}
                    />
                )
            )}
            <View style={styles.body}>
                <View style={styles.header}>
                    {quest.iconUrl && !iconFailed ? (
                        <Image
                            source={{ uri: quest.iconUrl }}
                            style={styles.icon}
                            onError={() => setIconFailed(true)}
                        />
                    ) : (
                        <View style={styles.icon} />
                    )}
                    <View style={styles.titles}>
                        <Text variant="text-md/semibold" lineClamp={2}>
                            {quest.name}
                        </Text>
                        {quest.game && quest.game !== quest.name && (
                            <Text
                                variant="text-xs/medium"
                                color="text-muted"
                                lineClamp={1}
                            >
                                {quest.game}
                            </Text>
                        )}
                    </View>
                </View>

                <DetailList details={questDetails(quest, Date.now())} />

                {!finished && (running || progress > 0) && (
                    <LiveProgress
                        quest={quest}
                        running={running}
                        hint={runningText}
                    />
                )}

                {running?.note && (
                    <Text
                        variant="text-sm/medium"
                        color="text-feedback-positive"
                    >
                        {running.note}
                    </Text>
                )}

                {waiting && !finished && !running && (
                    <Text variant="text-sm/medium" color="text-muted">
                        {waiting}
                    </Text>
                )}

                {quest.kind === 'console' && !finished && !running && (
                    <Text variant="text-sm/medium" color="text-muted">
                        {quest.taskTypes.length > 1
                            ? BothConsolesHint
                            : ConsoleHint[quest.taskType]}
                    </Text>
                )}

                {finished ? (
                    <Stack spacing={8}>
                        <Text
                            variant="text-sm/semibold"
                            color="text-feedback-positive"
                        >
                            {quest.claimUntil
                                ? `Concluída! Colete até ${shortDate(quest.claimUntil)}`
                                : 'Concluída! O prêmio está esperando por você'}
                        </Text>
                        <Button
                            text={claiming ? 'Coletando...' : 'Coletar prêmio'}
                            variant="primary"
                            size="sm"
                            icon={getAssetIdByName('GiftIcon')}
                            loading={claiming}
                            disabled={claiming}
                            onPress={onClaim}
                        />
                    </Stack>
                ) : running ? (
                    <Button
                        text="Cancelar"
                        variant="destructive"
                        size="sm"
                        onPress={onCancel}
                    />
                ) : (
                    <Button
                        text={
                            quest.kind === 'console'
                                ? 'Começar no console'
                                : progress > 0
                                  ? 'Continuar'
                                  : 'Fazer'
                        }
                        variant="primary"
                        size="sm"
                        icon={getAssetIdByName('PlayIcon')}
                        disabled={disabled}
                        onPress={onStart}
                    />
                )}
            </View>
        </Card>
    )
}
