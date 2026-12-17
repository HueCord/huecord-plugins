const StandingBlockState = 400

export interface Standing {
    state: number | null
    label: string | null
    blocked: boolean
    questSuspendedUntil: number | null
}

const StandingLabels: Record<number, string> = {
    100: 'Tudo certo',
    200: 'Limitada',
    300: 'Muito limitada',
    400: 'Em risco',
    500: 'Suspensa',
}

const PtMonths: Record<string, number> = {
    jan: 0,
    fev: 1,
    mar: 2,
    abr: 3,
    mai: 4,
    jun: 5,
    jul: 6,
    ago: 7,
    set: 8,
    out: 9,
    nov: 10,
    dez: 11,
}
const EnMonths: Record<string, number> = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
}

function suspensionEnd(text: unknown): number | null {
    const s = String(text ?? '').toLowerCase()
    if (!/(miss(ões|oes|ão|ao)|quests?)/.test(s) || !/suspen/.test(s))
        return null
    let match =
        /até\s+(\d{1,2})\s+de\s+([a-zç]{3})[a-zç]*\.?\s+de\s+(\d{4})/.exec(s)
    if (match) {
        const month = PtMonths[match[2]!]
        return month === undefined
            ? null
            : Date.UTC(Number(match[3]), month, Number(match[1]) + 1, 3)
    }
    match = /until\s+([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s)
    if (match) {
        const month = EnMonths[match[1]!]
        return month === undefined
            ? null
            : Date.UTC(Number(match[3]), month, Number(match[2]) + 1, 3)
    }
    return null
}

export function parseStanding(data: any, now: number): Standing {
    const raw = Number(data?.account_standing?.state)
    const state =
        data?.account_standing?.state != null && Number.isFinite(raw)
            ? raw
            : null
    let until = 0
    for (const classification of Array.isArray(data?.classifications)
        ? data.classifications
        : [])
        for (const action of Array.isArray(classification?.actions)
            ? classification.actions
            : [])
            for (const text of Array.isArray(action?.descriptions)
                ? action.descriptions
                : []) {
                const end = suspensionEnd(text)
                if (end !== null && end > until) until = end
            }

    return {
        state,
        label: state === null ? null : (StandingLabels[state] ?? null),
        blocked: state !== null && state >= StandingBlockState,
        questSuspendedUntil: until > now ? until : null,
    }
}
