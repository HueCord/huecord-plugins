import type { Draft, Place } from './entries'
import type { Scheduler } from './scheduler'

const listeners = new Set<() => void>()

export const instance: {
    scheduler?: Scheduler
    userId?(): string | undefined
    placeOf?(channelId: string): Place | null
    openChannelId?(): string | null | undefined
    draft?: Draft
} = {}

export function setDraft(draft: Draft | undefined) {
    instance.draft = draft
    for (const listener of listeners) listener()
}

export function subscribeDraft(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}
