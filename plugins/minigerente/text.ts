import type { JobEnd } from './runner'
import type { Task } from './tasks'

export const count = (
    n: number,
    [singular, plural]: readonly [string, string],
) => `${n.toLocaleString('pt-BR')} ${n === 1 ? singular : plural}`

const Reasons: Record<Exclude<JobEnd, null | 'stopped'>, string> = {
    rate_limit:
        'o Discord pediu para esperar tempo demais, tente de novo mais tarde',
    error: 'muitos erros seguidos, parei por segurança',
    auth: 'a sessão mudou ou expirou',
    nosearch:
        'a pesquisa do Discord não está disponível aqui, limpe cada canal separadamente',
    unreadable: 'não consegui ler as mensagens desta conversa',
}

function details({ info, job }: Task) {
    const parts = [count(job.ok, info.noun)]
    if (job.skipped)
        parts.push(
            count(job.skipped, [
                'não pôde ser feita',
                'não puderam ser feitas',
            ]),
        )
    if (job.failed) parts.push(count(job.failed, ['falhou', 'falharam']))
    return parts.join(' · ')
}

export function resultText(task: Task, end: JobEnd) {
    const { title } = task.info
    if (end === null) return `${title} concluído: ${details(task)}.`
    if (end === 'stopped') return `${title} parado: ${details(task)}.`
    return `${title} interrompido: ${Reasons[end]}. ${details(task)}.`
}

export const percentOf = ({ job }: Task) =>
    job.total ? Math.min(100, Math.floor((job.done / job.total) * 100)) : null

export function progressText({ info, job }: Task) {
    const progress =
        job.total !== null
            ? `${job.done.toLocaleString('pt-BR')} de ${job.total.toLocaleString('pt-BR')}`
            : `${count(job.ok, info.noun)} até agora`
    const state = job.stopped
        ? ' · parando'
        : job.waitingMs
          ? ' · esperando o Discord liberar'
          : ''
    return `${progress}${state}`
}

export const statusText = (task: Task | null) =>
    task
        ? `${task.info.title}: ${progressText(task)}.`
        : 'Nenhuma tarefa rodando.'
