import type { Queue, Running } from './controller'
import type { Amount } from './plan'

const plural = (count: number, one: string, many: string) =>
    `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`

export const gamesText = (count: number) => plural(count, 'jogo', 'jogos')
export const hoursText = (count: number) => plural(count, 'hora', 'horas')
export const daysText = (count: number) => plural(count, 'dia', 'dias')

export const amountText = ({ games, hours }: Amount) =>
    [
        ...(games ? [plural(games, 'jogo diferente', 'jogos diferentes')] : []),
        ...(hours ? [`${hoursText(hours)} de jogo`] : []),
    ].join(' e ')

export function whenText(at: number, now: number) {
    const minutes = Math.max(1, Math.ceil((at - now) / 60_000))
    if (minutes < 60) return `em ${plural(minutes, 'minuto', 'minutos')}`
    return `em ${plural(Math.round(minutes / 60), 'hora', 'horas')}`
}

export function queueText(queue: Queue, running: Running | null, now: number) {
    const left = `Falta enviar ${amountText(queue)}.`
    if (running)
        return running.total
            ? `Enviando ${running.done} de ${running.total}. ${left}`
            : `Preparando o envio. ${left}`
    const state = queue.paused
        ? 'Pausado.'
        : queue.nextRunAt
          ? `Continua sozinho ${whenText(queue.nextRunAt, now)}, com o app aberto.`
          : ''
    return [queue.note, left, state].filter(Boolean).join(' ')
}
