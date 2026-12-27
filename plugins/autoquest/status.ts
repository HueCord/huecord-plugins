import { isAutomatic } from './auto'
import { clockTime } from './time'
import type { State } from './controller'

type AutoState = Pick<
    State,
    'quests' | 'waiting' | 'pausedUntil' | 'running' | 'loading' | 'error'
>

export function waitingText(until: number | undefined, now: number) {
    return until && until > now
        ? `O modo automático tenta de novo ${clockTime(until, now)}. Para fazer agora, toque no botão.`
        : null
}

export function autoStatus(state: AutoState, pc: boolean, now: number) {
    if (state.running) return 'Fazendo uma missão agora.'
    if (state.pausedUntil > now)
        return `O Discord recusou 3 missões seguidas. Volto a tentar ${clockTime(state.pausedUntil, now)}.`
    if (state.error) return 'Parado: não consegui ver as missões.'
    if (state.loading) return 'Procurando missões...'

    const pending = state.quests.filter(quest => quest.status !== 'completed')
    if (!pending.length)
        return 'Nenhuma missão para fazer agora. Procuro de novo a cada 10 minutos.'

    const doable = pending.filter(quest => isAutomatic(quest, pc))
    if (!doable.length)
        return 'As missões da lista são de console e só contam com você jogando.'

    const next = Math.min(...doable.map(({ id }) => state.waiting[id] ?? 0))
    return next > now
        ? `A última tentativa falhou. Tento de novo ${clockTime(next, now)}.`
        : 'Começa em até 1 minuto.'
}
