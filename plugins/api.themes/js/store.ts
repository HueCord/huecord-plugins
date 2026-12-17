import {
    addAssetOverride,
    getAssetsByName,
    removeAssetOverride,
} from '@huecord/assets'
import { pluginDistDirFor } from '@huecord/plugins/constants'
import { createStore } from 'zustand/vanilla'
import {
    discordColors,
    refreshThemedComponents,
    resolvePreviewColors,
    setThemeColors,
} from './colors'
import {
    readPreviewEmoji,
    readThemesState,
    registerPreviewFont,
    writeBackgroundSettings,
    writeColorsSelection,
    writeEmojiSelection,
    writeFontsSelection,
    writeIconsSelection,
} from './native'
import type { PackagerAsset } from '@huecord/assets/types'
import type { PluginManifest } from '@huecord/plugins/types'
import type {
    BackgroundSettings,
    ColorsSelection,
    EmojiPackDefinition,
    EmojiSelection,
    FontPackDefinition,
    FontRole,
    FontSource,
    FontsSelection,
    IconPackDefinition,
    IconsSelection,
    ThemeBackground,
    ThemeBase,
    ThemeDefinition,
    ThemeGroupDefinition,
    ThemesState,
} from './types'

export interface RegisteredGroup extends Partial<ThemeGroupDefinition> {
    themes: Record<string, ThemeDefinition>
    fontPacks: Record<string, FontPackDefinition>
    iconPacks: Record<string, IconPackDefinition>
    emojiPacks: Record<string, EmojiPackDefinition>
}

export type EntryKind = 'themes' | 'fontPacks' | 'iconPacks' | 'emojiPacks'

export interface ThemesProvider {
    name: string
    icon?: string
}

export interface ThemesStoreState {
    providers: Record<string, ThemesProvider>
    groups: Record<string, Record<string, RegisteredGroup>>
    selected: ThemesState
}

export const themesStore = createStore<ThemesStoreState>(() => ({
    providers: {},
    groups: {},
    selected: { format: 1 },
}))

export function loadSelections() {
    const selected = readThemesState()
    themesStore.setState({ selected })

    setThemeColors(selected.colors?.values)
    applyIconOverrides(undefined, selected.icons)
}

export function unloadSelections() {
    setThemeColors(undefined)
    applyIconOverrides(themesStore.getState().selected.icons, undefined)
}

export function registerProvider(plugin: string, manifest: PluginManifest) {
    themesStore.setState(state => ({
        providers: {
            ...state.providers,
            [plugin]: { name: manifest.name, icon: manifest.icon },
        },
    }))
}

export function registerGroup(
    plugin: string,
    groupId: string,
    group: ThemeGroupDefinition,
) {
    updateGroup(plugin, groupId, current => ({ ...current, ...group }))
}

export function registerTheme(
    plugin: string,
    groupId: string,
    themeId: string,
    theme: ThemeDefinition,
) {
    registerEntry(plugin, groupId, 'themes', themeId, theme)

    if (
        isSelected(
            themesStore.getState().selected.colors,
            plugin,
            groupId,
            themeId,
        )
    )
        selectTheme(plugin, groupId, themeId).catch(() => {})
}

export function registerFontPack(
    plugin: string,
    groupId: string,
    packId: string,
    pack: FontPackDefinition,
) {
    registerEntry(plugin, groupId, 'fontPacks', packId, pack)

    const update: Record<string, FontSource | null> = {}
    const sources = fontSourcesOf(plugin, groupId, packId, pack)
    for (const [family, source] of Object.entries(
        themesStore.getState().selected.fonts?.families ?? {},
    ))
        if (isFromPack(source, plugin, groupId, packId))
            update[family] = sources[family] ?? null

    updateFonts(update).catch(() => {})
}

export function registerIconPack(
    plugin: string,
    groupId: string,
    packId: string,
    pack: IconPackDefinition,
) {
    registerEntry(plugin, groupId, 'iconPacks', packId, pack)

    if (
        isSelected(
            themesStore.getState().selected.icons,
            plugin,
            groupId,
            packId,
        )
    )
        selectIconPack(plugin, groupId, packId).catch(() => {})
}

export function registerEmojiPack(
    plugin: string,
    groupId: string,
    packId: string,
    pack: EmojiPackDefinition,
) {
    registerEntry(plugin, groupId, 'emojiPacks', packId, pack)

    if (
        isSelected(
            themesStore.getState().selected.emoji,
            plugin,
            groupId,
            packId,
        )
    )
        selectEmojiPack(plugin, groupId, packId).catch(() => {})
}

export function unregisterAll(plugin: string) {
    themesStore.setState(state => ({
        providers: without(state.providers, plugin),
        groups: without(state.groups, plugin),
    }))
}

export async function clearSelectionsOf(plugin: string) {
    const { colors, fonts, icons, emoji } = themesStore.getState().selected

    await Promise.all([
        colors?.plugin === plugin && selectTheme(null),
        fonts && clearFontsOf(plugin, fonts),
        icons?.plugin === plugin && selectIconPack(null),
        emoji?.plugin === plugin && selectEmojiPack(null),
    ])
}

export function selectTheme(plugin: null): Promise<void>
export function selectTheme(
    plugin: string,
    groupId: string,
    themeId: string,
): Promise<void>
export async function selectTheme(
    plugin: string | null,
    groupId?: string,
    themeId?: string,
) {
    let selection: ColorsSelection | undefined

    if (plugin !== null) {
        const theme = entryOf(plugin, groupId!, 'themes', themeId!)
        const discord = discordColors()
        if (!discord)
            throw new Error('As cores do Discord ainda não foram carregadas')

        selection = {
            plugin,
            group: groupId!,
            theme: themeId!,
            values: theme.getColors(discord),
        }
    }

    if (sameJson(themesStore.getState().selected.colors, selection)) return

    setThemeColors(selection?.values)
    setSelected({ colors: selection })
    try {
        await writeColorsSelection(selection ?? null)
    } finally {
        refreshThemedComponents()
    }
}

export function selectFontPack(plugin: null): Promise<void>
export function selectFontPack(
    plugin: string,
    groupId: string,
    packId: string,
): Promise<void>
export async function selectFontPack(
    plugin: string | null,
    groupId?: string,
    packId?: string,
) {
    const update: Record<string, FontSource | null> = {}
    for (const family in themesStore.getState().selected.fonts?.families)
        update[family] = null

    if (plugin !== null)
        Object.assign(update, packFontSourcesOf(plugin, groupId!, packId!))

    return updateFonts(update)
}

export function selectFontRole(role: FontRole, plugin: null): Promise<void>
export function selectFontRole(
    role: FontRole,
    plugin: string,
    groupId: string,
    packId: string,
): Promise<void>
export async function selectFontRole(
    role: FontRole,
    plugin: string | null,
    groupId?: string,
    packId?: string,
) {
    const update: Record<string, FontSource | null> = {}
    for (const family in themesStore.getState().selected.fonts?.families)
        if (fontRoleOf(family) === role) update[family] = null

    if (plugin !== null)
        for (const [family, source] of Object.entries(
            packFontSourcesOf(plugin, groupId!, packId!),
        ))
            if (fontRoleOf(family) === role) update[family] = source

    return updateFonts(update)
}

export function selectFontFamily(family: string, plugin: null): Promise<void>
export function selectFontFamily(
    family: string,
    plugin: string,
    groupId: string,
    packId: string,
): Promise<void>
export async function selectFontFamily(
    family: string,
    plugin: string | null,
    groupId?: string,
    packId?: string,
) {
    if (plugin === null) return updateFonts({ [family]: null })

    const source = packFontSourcesOf(plugin, groupId!, packId!)[family]
    if (!source)
        throw new Error(
            `O pacote de fontes ${plugin}/${groupId}/${packId} não tem a família ${family}`,
        )
    return updateFonts({ [family]: source })
}

const SansFamilyPattern = /^(?:ggsans|NotoSans)-/

const MonoFamilyPattern = /^(?:ggmono|SourceCodePro)-/

export function fontRoleOf(family: string): FontRole | undefined {
    if (SansFamilyPattern.test(family)) return 'sans'
    if (MonoFamilyPattern.test(family)) return 'mono'
}

export function fontRoleSelectionOf(
    fonts: FontsSelection | undefined,
    role?: FontRole,
): { plugin: string; group: string; pack: string } | 'custom' | null {
    const inScope = (family: string) => !role || fontRoleOf(family) === role
    const picked = Object.entries(fonts?.families ?? {}).filter(([family]) =>
        inScope(family),
    )
    if (!picked.length) return null

    const [, { plugin, group, pack }] = picked[0]!
    if (!picked.every(([, source]) => isFromPack(source, plugin, group, pack)))
        return 'custom'

    const registered =
        themesStore.getState().groups[plugin]?.[group]?.fontPacks[pack]
    if (
        registered &&
        Object.keys(registered.families).filter(inScope).length !==
            picked.length
    )
        return 'custom'

    return { plugin, group, pack }
}

export function selectIconPack(plugin: null): Promise<void>
export function selectIconPack(
    plugin: string,
    groupId: string,
    packId: string,
): Promise<void>
export async function selectIconPack(
    plugin: string | null,
    groupId?: string,
    packId?: string,
) {
    let selection: IconsSelection | undefined

    if (plugin !== null) {
        const pack = entryOf(plugin, groupId!, 'iconPacks', packId!)

        const icons: Record<string, string> = {}
        const drawables: Record<string, string> = {}

        for (const [name, path] of Object.entries(pack.icons)) {
            const file = resolvePath(plugin, path)
            icons[name] = file

            for (const asset of Object.values(getAssetsByName(name) ?? {}))
                if (asset && '__packager_asset' in asset)
                    drawables[androidResourceIdentifierOf(asset)] = file
        }

        selection = { plugin, group: groupId!, pack: packId!, icons, drawables }
    }

    const previous = themesStore.getState().selected.icons
    if (sameJson(previous, selection)) return

    applyIconOverrides(previous, selection)
    setSelected({ icons: selection })
    try {
        await writeIconsSelection(selection ?? null)
    } finally {
        refreshThemedComponents()
    }
}

export function selectEmojiPack(plugin: null): Promise<void>
export function selectEmojiPack(
    plugin: string,
    groupId: string,
    packId: string,
): Promise<void>
export async function selectEmojiPack(
    plugin: string | null,
    groupId?: string,
    packId?: string,
) {
    let selection: EmojiSelection | undefined

    if (plugin !== null) {
        const pack = entryOf(plugin, groupId!, 'emojiPacks', packId!)
        selection = {
            plugin,
            group: groupId!,
            pack: packId!,
            ...emojiSourcesOf(plugin, pack),
        }
    }

    if (sameJson(themesStore.getState().selected.emoji, selection)) return

    setSelected({ emoji: selection })
    await writeEmojiSelection(selection ?? null)
}

export function previewColorsOf(
    plugin: string | null,
    groupId: string,
    themeId: string,
    theme: ThemeBase,
    names: string[],
    context?: object,
) {
    if (plugin === null)
        return resolvePreviewColors(undefined, theme, names, context)

    const discord = discordColors()
    if (!discord) return

    return resolvePreviewColors(
        entryOf(plugin, groupId, 'themes', themeId).getColors(discord),
        theme,
        names,
        context,
    )
}

const PreviewFontFamilies = ['ggsans-Normal', 'ggsans-Medium']

export function previewFontFamilyOf(
    plugin: string,
    groupId: string,
    packId: string,
    candidates?: string[],
) {
    const families = fontFamiliesOf(
        plugin,
        entryOf(plugin, groupId, 'fontPacks', packId),
    )
    const family = candidates
        ? candidates.find(name => name in families)
        : (PreviewFontFamilies.find(name => name in families) ??
          Object.keys(families)[0])
    if (!family) return

    const name = `huecord-themes-preview:${[plugin, groupId, packId, family].map(encodeURIComponent).join('/')}`
    registerPreviewFont(name, families[family]!)
    return name
}

export function previewEmojiOf(
    plugin: string | null,
    groupId: string,
    packId: string,
    codepoints: string[],
) {
    return readPreviewEmoji(
        plugin === null
            ? null
            : emojiSourcesOf(
                  plugin,
                  entryOf(plugin, groupId, 'emojiPacks', packId),
              ),
        codepoints,
    )
}

export function previewIconsOf(
    plugin: string,
    groupId: string,
    packId: string,
    max: number,
) {
    const pack = entryOf(plugin, groupId, 'iconPacks', packId)
    const icons: [name: string, path: string][] = []

    for (const [name, path] of Object.entries(pack.icons)) {
        icons.push([name, resolvePath(plugin, path)])
        if (icons.length === max) break
    }

    return icons
}

function fontFamiliesOf(plugin: string, pack: FontPackDefinition) {
    const families: Record<string, FontSource['variants']> = {}
    for (const [family, variants] of Object.entries(pack.families))
        families[family] =
            variants === 'system-ui'
                ? [{ path: 'system-ui', weight: 400, italic: false, axes: {} }]
                : variants.map(variant => ({
                      path: resolvePath(plugin, variant.path),
                      weight: variant.weight ?? 400,
                      italic: variant.italic ?? false,
                      axes: variant.axes ?? {},
                  }))
    return families
}

function fontSourcesOf(
    plugin: string,
    groupId: string,
    packId: string,
    pack: FontPackDefinition,
) {
    const sources: Record<string, FontSource> = {}
    for (const [family, variants] of Object.entries(
        fontFamiliesOf(plugin, pack),
    ))
        sources[family] = { plugin, group: groupId, pack: packId, variants }
    return sources
}

function packFontSourcesOf(plugin: string, groupId: string, packId: string) {
    return fontSourcesOf(
        plugin,
        groupId,
        packId,
        entryOf(plugin, groupId, 'fontPacks', packId),
    )
}

function isFromPack(
    source: FontSource,
    plugin: string,
    groupId: string,
    packId: string,
) {
    return (
        source.plugin === plugin &&
        source.group === groupId &&
        source.pack === packId
    )
}

function clearFontsOf(plugin: string, fonts: FontsSelection) {
    const update: Record<string, null> = {}
    for (const [family, source] of Object.entries(fonts.families))
        if (source.plugin === plugin) update[family] = null
    return updateFonts(update)
}

async function updateFonts(update: Record<string, FontSource | null>) {
    const current = themesStore.getState().selected.fonts
    const families = { ...current?.families }

    for (const [family, source] of Object.entries(update))
        if (source) families[family] = source
        else delete families[family]

    const selection = Object.keys(families).length ? { families } : undefined
    if (sameJson(current, selection)) return

    setSelected({ fonts: selection })
    await writeFontsSelection(selection ?? null)
}

function emojiSourcesOf(plugin: string, pack: EmojiPackDefinition) {
    return {
        images: pack.images && resolvePath(plugin, pack.images),
        font:
            pack.font === 'system' || !pack.font
                ? pack.font
                : resolvePath(plugin, pack.font),
    }
}

function isSelected(
    selection:
        | { plugin: string; group: string; theme?: string; pack?: string }
        | undefined,
    plugin: string,
    groupId: string,
    id: string,
) {
    return (
        selection?.plugin === plugin &&
        selection.group === groupId &&
        (selection.theme ?? selection.pack) === id
    )
}

function entryOf<K extends EntryKind>(
    plugin: string,
    groupId: string,
    kind: K,
    id: string,
): RegisteredGroup[K][string] {
    const entry = themesStore.getState().groups[plugin]?.[groupId]?.[kind][id]
    if (!entry)
        throw new Error(`Não registrado: ${plugin}/${groupId}/${id} (${kind})`)
    return entry as RegisteredGroup[K][string]
}

function applyIconOverrides(
    previous: IconsSelection | undefined,
    next: IconsSelection | undefined,
) {
    if (previous) for (const name in previous.icons) removeAssetOverride(name)
    if (next)
        for (const [name, file] of Object.entries(next.icons))
            addAssetOverride(name, { uri: `file://${file}` })
}

function androidResourceIdentifierOf(asset: PackagerAsset) {
    const base = (asset.httpServerLocation ?? '').replace(/^\//, '')
    return `${base}/${asset.name}`
        .toLowerCase()
        .replace(/\//g, '_')
        .replace(/[^a-z0-9_]/g, '')
        .replace(/^(?:assets|assetsunstable_path)_/, '')
}

export interface ActiveBackground {
    uri: string
    opacity?: number
    blur: number
    dimming: number
}

let lastActiveBackground:
    | {
          theme: ThemeBackground | undefined
          settings: BackgroundSettings | undefined
          value: ActiveBackground | undefined
      }
    | undefined

export function themeBackgroundOf({ groups, selected }: ThemesStoreState) {
    const colors = selected.colors
    if (colors)
        return groups[colors.plugin]?.[colors.group]?.themes[colors.theme]
            ?.background
}

export function activeBackgroundOf(state: ThemesStoreState) {
    const theme = themeBackgroundOf(state)
    const settings = state.selected.background
    if (
        lastActiveBackground &&
        lastActiveBackground.theme === theme &&
        lastActiveBackground.settings === settings
    )
        return lastActiveBackground.value

    const source = settings?.source ?? 'theme'
    const base = source === 'theme' ? theme : undefined
    const path = source === 'custom' ? settings?.path : base?.path

    const value: ActiveBackground | undefined = path
        ? {
              uri: imageUriOf(path, state.selected.colors?.plugin),
              opacity: settings?.opacity ?? base?.opacity,
              blur: settings?.blur ?? base?.blur ?? 0,
              dimming: settings?.dimming ?? base?.dimming ?? 0.7,
          }
        : undefined

    lastActiveBackground = { theme, settings, value }
    return value
}

export async function setBackgroundSettings(
    settings: BackgroundSettings | null,
) {
    if (
        sameJson(
            themesStore.getState().selected.background,
            settings ?? undefined,
        )
    )
        return

    setSelected({ background: settings ?? undefined })
    try {
        await writeBackgroundSettings(settings)
    } finally {
        refreshThemedComponents()
    }
}

export { importBackgroundImage } from './native'

function imageUriOf(path: string, plugin: string | undefined) {
    if (/^https?:\/\//i.test(path)) return path
    if (path.startsWith('/')) return `file://${path}`
    return plugin ? `file://${resolvePath(plugin, path)}` : path
}

function resolvePath(plugin: string, path: string) {
    return path.startsWith('/') ? path : `${pluginDistDirFor(plugin)}/${path}`
}

function setSelected(update: Partial<ThemesState>) {
    themesStore.setState(state => ({
        selected: { ...state.selected, ...update },
    }))
}

function registerEntry<K extends EntryKind>(
    plugin: string,
    groupId: string,
    kind: K,
    id: string,
    entry: RegisteredGroup[K][string],
) {
    updateGroup(plugin, groupId, current => ({
        ...current,
        [kind]: { ...current[kind], [id]: entry },
    }))
}

function updateGroup(
    plugin: string,
    groupId: string,
    update: (group: RegisteredGroup) => RegisteredGroup,
) {
    themesStore.setState(state => {
        const current = state.groups[plugin]?.[groupId] ?? {
            themes: {},
            fontPacks: {},
            iconPacks: {},
            emojiPacks: {},
        }

        return {
            groups: {
                ...state.groups,
                [plugin]: {
                    ...state.groups[plugin],
                    [groupId]: update(current),
                },
            },
        }
    })
}

function without<T>(map: Record<string, T>, plugin: string) {
    if (!(plugin in map)) return map
    const { [plugin]: _, ...rest } = map
    return rest
}

function sameJson(a: unknown, b: unknown) {
    return JSON.stringify(a) === JSON.stringify(b)
}
