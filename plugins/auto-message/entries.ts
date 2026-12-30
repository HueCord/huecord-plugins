const MinuteMs = 60_000
const JitterRatio = 0.05
const DiscordEpoch = 1_420_070_400_000

export const MinIntervalMinutes = 5
export const MaxIntervalMinutes = 7 * 24 * 60
export const MaxEntries = 10
export const MaxTextLength = 2000
export const MaxFailures = 5
export const RetryMs = 5 * MinuteMs
export const OfflineRetryMs = MinuteMs

export interface Entry {
    id: string
    userId: string
    channelId: string
    guildId: string | null
    place: string
    text: string
    intervalMinutes: number
    enabled: boolean
    nextAt: number
    failures: number
    problem: string | null
}

export interface Settings {
    entries: Entry[]
}

export const DefaultSettings: Settings = { entries: [] }

export interface Place {
    channelId: string
    guildId: string | null
    name: string
}

export interface Draft {
    id: string | null
    place: Place | null
    text: string
    interval: string
}

export type Outcome =
    | { kind: 'sent' }
    | { kind: 'wait'; ms: number }
    | { kind: 'offline' }
    | { kind: 'failed'; reason: string }
    | { kind: 'refused'; reason: string }

export const emptyDraft = (place: Place | null = null): Draft => ({
    id: null,
    place,
    text: '',
    interval: '60',
})

export const draftOf = (entry: Entry): Draft => ({
    id: entry.id,
    place: {
        channelId: entry.channelId,
        guildId: entry.guildId,
        name: entry.place,
    },
    text: entry.text,
    interval: String(entry.intervalMinutes),
})

export const isCommand = (text: string) => /^\/\S/.test(text.trim())

export function parseChannelId(input: string) {
    const text = input.trim()
    const link = /discord\.com\/channels\/(?:\d+|@me)\/(\d{15,21})/.exec(text)
    if (link) return link[1]!
    return /^(?:<#)?(\d{15,21})>?$/.exec(text)?.[1] ?? null
}

export function parseInterval(input: string) {
    const minutes = Number(input.trim())
    return Number.isInteger(minutes) &&
        minutes >= MinIntervalMinutes &&
        minutes <= MaxIntervalMinutes
        ? minutes
        : null
}

export function draftProblem({ place, text, interval }: Draft) {
    if (!place) return 'Escolha o canal.'
    if (!text.trim()) return 'Escreva a mensagem ou o comando.'
    if (text.trim().length > MaxTextLength)
        return `O texto passa de ${MaxTextLength} letras.`
    if (parseInterval(interval) === null)
        return `O intervalo vai de ${MinIntervalMinutes} minutos a 7 dias (${MaxIntervalMinutes} minutos).`
    return null
}

export const nextTime = (
    now: number,
    intervalMinutes: number,
    random: () => number = Math.random,
) => now + Math.round(intervalMinutes * MinuteMs * (1 + random() * JitterRatio))

export function saveDraft(
    entries: Entry[],
    draft: Draft,
    userId: string,
    now: number,
): Entry[] {
    const intervalMinutes = parseInterval(draft.interval)
    if (draftProblem(draft) || !draft.place || intervalMinutes === null)
        return entries

    const fields = {
        userId,
        channelId: draft.place.channelId,
        guildId: draft.place.guildId,
        place: draft.place.name,
        text: draft.text.trim(),
        intervalMinutes,
        nextAt: nextTime(now, intervalMinutes),
        failures: 0,
        problem: null,
    }
    if (entries.some(({ id }) => id === draft.id))
        return entries.map(entry =>
            entry.id === draft.id ? { ...entry, ...fields } : entry,
        )
    if (entries.length >= MaxEntries) return entries
    return [
        ...entries,
        {
            ...fields,
            id: `${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`,
            enabled: true,
        },
    ]
}

export const changeEntry = (
    entries: Entry[],
    id: string,
    change: (entry: Entry) => Entry,
) => entries.map(entry => (entry.id === id ? change(entry) : entry))

export const toggle =
    (enabled: boolean, now: number) =>
    (entry: Entry): Entry => ({
        ...entry,
        enabled,
        failures: 0,
        problem: null,
        nextAt: nextTime(now, entry.intervalMinutes),
    })

export const dueEntry = (entries: Entry[], userId: string, now: number) =>
    entries
        .filter(
            entry =>
                entry.enabled && entry.userId === userId && entry.nextAt <= now,
        )
        .sort((a, b) => a.nextAt - b.nextAt)[0]

export const settle =
    (outcome: Outcome, now: number) =>
    (entry: Entry): Entry => {
        switch (outcome.kind) {
            case 'sent':
                return {
                    ...entry,
                    failures: 0,
                    problem: null,
                    nextAt: nextTime(now, entry.intervalMinutes),
                }
            case 'wait':
                return { ...entry, nextAt: now + outcome.ms }
            case 'offline':
                return { ...entry, nextAt: now + OfflineRetryMs }
            case 'refused':
                return { ...entry, enabled: false, problem: outcome.reason }
            case 'failed': {
                const failures = entry.failures + 1
                return {
                    ...entry,
                    failures,
                    enabled: failures < MaxFailures,
                    problem: outcome.reason,
                    nextAt: now + RetryMs,
                }
            }
        }
    }

export const nonceAt = (now: number) =>
    (
        (BigInt(now - DiscordEpoch) << BigInt(22)) +
        BigInt(Math.floor(Math.random() * 4_194_304))
    ).toString()

export function intervalText(minutes: number) {
    if (minutes % 1440 === 0) {
        const days = minutes / 1440
        return days === 1 ? '1 dia' : `${days} dias`
    }
    if (minutes % 60 === 0) {
        const hours = minutes / 60
        return hours === 1 ? '1 hora' : `${hours} horas`
    }
    return `${minutes} minutos`
}

export function statusOf(
    entry: Entry,
    userId: string | undefined,
    now: number,
) {
    if (entry.userId !== userId) return 'Criada em outra conta'
    if (!entry.enabled)
        return entry.problem ? `Parou: ${entry.problem}` : 'Desligada'

    const minutes = Math.ceil((entry.nextAt - now) / MinuteMs)
    const next =
        minutes <= 0
            ? 'Enviando em instantes'
            : minutes < 60
              ? `Próximo envio em ${minutes} min`
              : `Próximo envio em ${Math.floor(minutes / 60)} h ${minutes % 60} min`
    return entry.problem ? `${next}. Última falha: ${entry.problem}` : next
}
