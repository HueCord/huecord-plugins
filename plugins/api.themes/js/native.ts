import { callNativeMethod, callNativeMethodSync } from '@huecord/modules/native'
import type {
    BackgroundSettings,
    ColorsSelection,
    EmojiSelection,
    FontsSelection,
    FontVariant,
    IconsSelection,
    ThemesState,
} from './types'

export function readThemesState(): ThemesState {
    return JSON.parse(callNativeMethodSync('huecord.themes.getState', []))
}

export function writeColorsSelection(selection: ColorsSelection | null) {
    return callNativeMethod('huecord.themes.setColors', [
        selection && JSON.stringify(selection),
    ])
}

export function writeFontsSelection(selection: FontsSelection | null) {
    return callNativeMethod('huecord.themes.setFonts', [
        selection && JSON.stringify(selection),
    ])
}

export function writeIconsSelection(selection: IconsSelection | null) {
    return callNativeMethod('huecord.themes.setIcons', [
        selection && JSON.stringify(selection),
    ])
}

export function writeEmojiSelection(selection: EmojiSelection | null) {
    return callNativeMethod('huecord.themes.setEmoji', [
        selection && JSON.stringify(selection),
    ])
}

export function writeBackgroundSettings(settings: BackgroundSettings | null) {
    return callNativeMethod('huecord.themes.setBackground', [
        settings && JSON.stringify(settings),
    ])
}

export function importBackgroundImage(uri: string) {
    return callNativeMethod('huecord.themes.importBackground', [uri])
}

export function registerPreviewFont(
    name: string,
    variants: Required<FontVariant>[],
) {
    callNativeMethodSync('huecord.themes.previewFont', [
        JSON.stringify({ name, variants }),
    ])
}

export async function readPreviewEmoji(
    pack: Pick<EmojiSelection, 'images' | 'font'> | null,
    codepoints: string[],
): Promise<(string | null)[]> {
    return JSON.parse(
        await callNativeMethod('huecord.themes.previewEmoji', [
            JSON.stringify({ pack, codepoints }),
        ]),
    )
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'huecord.themes.getState': [[], string]
        'huecord.themes.setColors': [[json: string | null], null]
        'huecord.themes.setFonts': [[json: string | null], null]
        'huecord.themes.setIcons': [[json: string | null], null]
        'huecord.themes.setEmoji': [[json: string | null], null]
        'huecord.themes.setBackground': [[json: string | null], null]
        'huecord.themes.importBackground': [[uri: string], string]
        'huecord.themes.previewFont': [[json: string], null]
        'huecord.themes.previewEmoji': [[json: string], string]
    }
}
