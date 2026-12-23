import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { Houses } from '../badges'
import { instance } from '../instance'
import { DailyHours, daysFor, GameGoals, HourGoals } from '../plan'
import { amountText, daysText, gamesText, hoursText, queueText } from '../text'
import { confirmStart, RiskText } from './confirm'
import GoalPicker from './GoalPicker'
import ProgressBar from './ProgressBar'
import type { House } from '../badges'
import type { Controller, State } from '../controller'

const { Button, Card, Stack, TableRadioGroup, TableRadioRow, Text } = Design

function QueueCard({
    controller,
    state: { queue, running },
}: {
    controller: Controller
    state: State
}) {
    if (!queue) return null

    return (
        <Card>
            <Stack spacing={10}>
                <Text variant="heading-md/semibold">Envio atual</Text>
                <Text variant="text-sm/medium" color="text-muted">
                    {queueText(queue, running, Date.now())}
                </Text>
                {running && running.total > 0 && (
                    <ProgressBar value={running.done} max={running.total} />
                )}
                <Button
                    text={queue.paused ? 'Continuar' : 'Pausar'}
                    variant="secondary"
                    size="sm"
                    onPress={
                        queue.paused ? controller.unpause : controller.pause
                    }
                />
                <Button
                    text="Cancelar envio"
                    variant="destructive"
                    size="sm"
                    onPress={controller.cancel}
                />
            </Stack>
        </Card>
    )
}

function Badges({
    controller,
    state,
}: {
    controller: Controller
    state: State
}) {
    const { profile, queue, loading } = state
    const [goal, setGoal] = useState({ games: 0, hours: 0 })
    const current = profile ?? { games: 0, hours: 0, house: null }
    const missing = controller.missing(goal)
    const chosen = goal.games > 0 || goal.hours > 0
    const needed = missing.games > 0 || missing.hours > 0
    const busy = queue !== null
    const summary = `Vou enviar ${amountText(missing)}, no máximo ${DailyHours} horas por dia. Deve levar ${daysText(daysFor(missing))}.`

    return (
        <>
            <GoalPicker
                icon="GameControllerIcon"
                title="Variedade de jogos"
                status={
                    profile
                        ? `Você tem ${gamesText(current.games)}. Escolha a meta.`
                        : 'Quantos jogos diferentes você jogou.'
                }
                unit="jogos"
                goals={GameGoals}
                current={current.games}
                value={goal.games}
                disabled={busy || !profile}
                onChange={games => setGoal(old => ({ ...old, games }))}
            />
            <GoalPicker
                icon="ClockIcon"
                title="Tempo de jogo"
                status={
                    profile
                        ? `Você tem ${hoursText(current.hours)}. Escolha a meta.`
                        : 'Quantas horas você jogou.'
                }
                unit="h"
                goals={HourGoals}
                current={current.hours}
                value={goal.hours}
                disabled={busy || !profile}
                onChange={hours => setGoal(old => ({ ...old, hours }))}
            />
            {!busy && chosen && (
                <Text variant="text-sm/medium" color="text-muted">
                    {needed
                        ? summary
                        : 'Já enviei o que falta para essa meta. O Discord leva de 1 a 3 dias para atualizar as badges.'}
                </Text>
            )}
            {!busy && (
                <Button
                    text="Começar"
                    disabled={!needed || loading}
                    onPress={() =>
                        confirmStart(summary, () => {
                            controller.start(missing)
                            setGoal({ games: 0, hours: 0 })
                        })
                    }
                />
            )}
        </>
    )
}

function Content({ controller }: { controller: Controller }) {
    const state = useSyncExternalStore(
        controller.subscribe,
        controller.getState,
    )
    const { profile, loading, error, joining } = state

    useEffect(() => void controller.refresh(), [controller])

    return (
        <ScrollView>
            <Page>
                <Stack spacing={16}>
                    <Card>
                        <Stack spacing={8}>
                            <Text variant="heading-md/semibold">
                                Experimental
                            </Text>
                            <Text variant="text-sm/medium" color="text-muted">
                                {RiskText}
                            </Text>
                        </Stack>
                    </Card>
                    {error && (
                        <Text
                            variant="text-sm/medium"
                            color="text-feedback-critical"
                        >
                            {error}
                        </Text>
                    )}
                    <QueueCard controller={controller} state={state} />
                    <Badges controller={controller} state={state} />
                    <TableRadioGroup
                        title="Casa do HypeSquad"
                        value={String(joining ?? profile?.house ?? '')}
                        onChange={(house: string) =>
                            void controller.joinHouse(Number(house) as House)
                        }
                    >
                        {Houses.map(([house, name]) => (
                            <TableRadioRow
                                key={house}
                                label={name}
                                value={String(house)}
                            />
                        ))}
                    </TableRadioGroup>
                    <Button
                        text={loading ? 'Carregando...' : 'Atualizar badges'}
                        variant="secondary"
                        disabled={loading}
                        onPress={() => void controller.refresh()}
                    />
                </Stack>
            </Page>
        </ScrollView>
    )
}

export default function Screen() {
    const { controller } = instance
    return controller ? <Content controller={controller} /> : null
}
