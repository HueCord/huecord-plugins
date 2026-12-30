import type { Count, FailureReason, Phase, Progress, Result } from './runner'

const PhaseLabels: Record<Phase, string> = {
    reading: 'Lendo o servidor de origem',
    cleaning: 'Limpando o servidor novo',
    roles: 'Criando cargos',
    emojis: 'Copiando emojis',
    channels: 'Criando canais',
    sounds: 'Copiando sons',
    settings: 'Aplicando configurações',
}

const FailureTexts: Record<FailureReason | 'unknown', string> = {
    auth: 'O Discord recusou a sua sessão. Entre de novo na conta e tente outra vez.',
    rate_limit:
        'O Discord pediu para ir mais devagar. Espere uns minutos e tente de novo.',
    offline:
        'A internet caiu no meio do caminho. O que já foi criado continua no servidor novo.',
    source_unavailable:
        'Não consegui ler o servidor de origem. Você ainda está nele?',
    target_unavailable: 'Não consegui abrir o seu servidor novo.',
    target_not_owner: 'O servidor novo precisa ser seu.',
    target_too_old:
        'Só dá para usar um servidor criado nas últimas 24 horas, para nunca apagar um servidor em uso.',
    same_server: 'Escolha dois servidores diferentes.',
    stopped: 'Parado. O que já foi criado continua no servidor novo.',
    unknown: 'Algo deu errado. Confira a internet e tente de novo.',
}

export const failureText = (reason: FailureReason | 'unknown') =>
    FailureTexts[reason]

export function progressText({ phase, done, total, waitingMs }: Progress) {
    const label = PhaseLabels[phase]
    const steps = total > 1 ? `${label}: ${done} de ${total}` : `${label}...`
    return waitingMs
        ? `${steps}. O Discord pediu uma pausa de ${Math.ceil(waitingMs / 1000)} s.`
        : steps
}

function countLine(label: string, { created, failed }: Count) {
    if (!created && !failed) return null
    return failed
        ? `${label}: ${created} (${failed} não ${failed === 1 ? 'foi' : 'foram'})`
        : `${label}: ${created}`
}

export function resultLines(result: Result): string[] {
    const { skipped } = result
    const ignored = [
        skipped.roles && `${skipped.roles} de cargos de bots`,
        skipped.channels && `${skipped.channels} de canais sem suporte`,
        skipped.emojis && `${skipped.emojis} de emojis`,
        skipped.sounds && `${skipped.sounds} de sons`,
    ].filter(Boolean)

    return [
        countLine('Cargos', result.roles),
        countLine('Canais e categorias', result.channels),
        countLine('Emojis', result.emojis),
        countLine('Sons', result.sounds),
        result.settings ? null : 'As configurações gerais não foram aceitas.',
        ignored.length
            ? `Ficaram de fora por limite do Discord: ${ignored.join(', ')}.`
            : null,
    ].filter((line): line is string => line !== null)
}
