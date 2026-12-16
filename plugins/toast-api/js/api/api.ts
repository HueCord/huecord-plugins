import { DEFAULTS } from '../defaults'
import {
    getSettingsSnapshot,
    setSettings,
    subscribeSettings,
} from '../lib/settings'
import {
    close,
    closeAll,
    list,
    pop,
    show as showEngine,
    update,
} from './engine'
import { subscribeEntries } from './store'
import type { ToastApiSettings, ToastEntry, ToastInput } from '../types'

export interface ToastApi {
    show(input: ToastInput | string): string
    update(id: string, patch: Partial<ToastInput>): boolean
    close(id: string): void
    closeAll(): void
    pop(): void
    list(): ToastEntry[]
    subscribe(cb: () => void): () => void
    settings: {
        get(): ToastApiSettings
        set(patch: Partial<ToastApiSettings>): void
        reset(): void
        subscribe(cb: () => void): () => void
    }
}

export const toasts: ToastApi = {
    show: showEngine,
    update,
    close,
    closeAll,
    pop,
    list,
    subscribe: subscribeEntries,
    settings: {
        get: getSettingsSnapshot,
        set: setSettings,
        reset: () => setSettings(DEFAULTS),
        subscribe: subscribeSettings,
    },
}
