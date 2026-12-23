import type { QuestKind } from './quests'

export interface ProgressSample {
    progress: number
    target: number
    syncedAt: number
    moving: boolean
    kind: QuestKind
}

const MaxAheadSeconds: Record<QuestKind, number> = {
    video: 20,
    desktop: 45,
    console: 100,
}

const UnconfirmedShare = 0.999

export function estimateProgress(
    { progress, target, syncedAt, moving, kind }: ProgressSample,
    now: number,
) {
    const elapsed = Math.max(0, (now - syncedAt) / 1000)
    const ahead = moving ? Math.min(elapsed, MaxAheadSeconds[kind]) : 0
    return Math.max(0, Math.min(progress + ahead, target * UnconfirmedShare))
}

export function percentText(value: number, target: number, digits = 0) {
    const scale = 10 ** digits
    const share = Math.min(1, Math.max(0, value / Math.max(1, target)))
    return `${(Math.floor(share * 100 * scale + 1e-6) / scale).toLocaleString(
        'pt-BR',
        { minimumFractionDigits: digits, maximumFractionDigits: digits },
    )}%`
}

export function remainingText(value: number, target: number) {
    const total = Math.max(0, Math.ceil(target - value))
    const minutes = Math.floor(total / 60)
    const seconds = total % 60
    if (!minutes) return `faltam ${seconds}s`
    return `faltam ${minutes}min ${String(seconds).padStart(2, '0')}s`
}
