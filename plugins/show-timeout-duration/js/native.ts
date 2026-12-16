import { callNativeMethodSync } from '@huecord/modules/native'

export type TimeoutEnds = Record<string, number>

export function putTimeoutEnds(ends: TimeoutEnds) {
    callNativeMethodSync('palmdevs.timeout.put', [JSON.stringify(ends)])
}

export function clearTimeoutEnds() {
    callNativeMethodSync('palmdevs.timeout.clear', [])
}

export function setTimeoutColors(text: number, icon: number) {
    callNativeMethodSync('palmdevs.timeout.colors', [text, icon])
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'palmdevs.timeout.colors': [[text: number, icon: number], null]
        'palmdevs.timeout.put': [[json: string], null]
        'palmdevs.timeout.clear': [[], null]
    }
}
