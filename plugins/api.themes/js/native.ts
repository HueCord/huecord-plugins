import {
	callNativeMethod,
	callNativeMethodSync,
} from '@huecord/modules/native'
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

/** Copies a picked image (`file://` or `content://`) into storage. Resolves to its absolute path. */
export function importBackgroundImage(uri: string) {
	return callNativeMethod('huecord.themes.importBackground', [uri])
}

/** Registers {@link name} as a font family React Native can render previews with. */
export function registerPreviewFont(
	name: string,
	variants: Required<FontVariant>[],
) {
	callNativeMethodSync('huecord.themes.previewFont', [
		JSON.stringify({ name, variants }),
	])
}

/**
 * Returns image paths of {@link codepoints} in {@link pack}, or Discord's when {@link pack} is `null`.
 *
 * @returns `null` when neither source provides a preview.
 */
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
