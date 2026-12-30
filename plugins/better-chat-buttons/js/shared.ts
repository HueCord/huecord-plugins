import type { DeepPartial } from '@huecord/utils/types'

export interface Settings {
    hide: {
        app: boolean
        thread: boolean
        gift: boolean
        voice: boolean
    }
    collapse: {
        actions: boolean
        send: boolean
    }
}

export const DefaultSettings: Settings = {
    collapse: {
        actions: true,
        send: false,
    },
    hide: {
        gift: true,
        app: true,
        thread: true,
        voice: true,
    },
}

export const withDefaults = (settings?: DeepPartial<Settings>): Settings => ({
    collapse: { ...DefaultSettings.collapse, ...settings?.collapse },
    hide: { ...DefaultSettings.hide, ...settings?.hide },
})
