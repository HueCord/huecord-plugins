import { callNativeMethodSync } from '@huecord/modules/native'

export function setChatListExtraSpacing(tag: number, extraDp: number) {
    try {
        callNativeMethodSync('palmdevs.typing.setExtraSpacing', [tag, extraDp])
    } catch {}
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'palmdevs.typing.setExtraSpacing': [
            [tag: number, extraDp: number],
            null,
        ]
    }
}
