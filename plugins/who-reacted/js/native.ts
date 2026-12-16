import { callNativeMethodSync } from '@huecord/modules/native'

export type Avatars = Record<string, string[]>

export function putAvatars(avatars: Avatars) {
    callNativeMethodSync('palmdevs.who-reacted.put', [JSON.stringify(avatars)])
}

export function getShownReactionKeys(): string[] {
    return JSON.parse(callNativeMethodSync('palmdevs.who-reacted.shown', []))
}

export function clearAvatars() {
    callNativeMethodSync('palmdevs.who-reacted.clear', [])
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'palmdevs.who-reacted.put': [[json: string], null]
        'palmdevs.who-reacted.shown': [[], string]
        'palmdevs.who-reacted.clear': [[], null]
    }
}
