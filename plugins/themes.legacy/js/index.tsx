/// <reference types="@huecord/themes-api" />

import { FileModule } from '@huecord/discord/native'
import { rm } from '@huecord/modules/native/fs'
import { pluginStorageDirFor } from '@huecord/plugins/constants'
import {
    fontFileExtensionOf,
    legacyFontFamilies,
    legacyThemeBackground,
    legacyThemeColors,
    parseLegacyFontPack,
    parseLegacyTheme,
} from './parsers'
import * as Settings from './settings'
import type { JsonStorage } from '@huecord/json-storage'
import type { PluginManifest } from '@huecord/plugins/types'
import type { ThemesApi } from '@huecord/themes-api/types'
import type { LegacyFontPack, LegacyTheme } from './parsers'

const GroupId = 'legacy'

export interface Storage {
    themes: Record<string, LegacyTheme>
    fonts: Record<
        string,
        { pack: LegacyFontPack; files: Record<string, string> }
    >
}

let storage: JsonStorage<Storage>
let manifest: PluginManifest
let themes: ThemesApi

export default plugin<{ jsonStorage: Storage }>({
    jsonStorage: {
        load: true,
        default: { themes: {}, fonts: {} },
    },
    async start(api) {
        storage = api.jsonStorage
        manifest = api.plugin.manifest
        themes = api.themes

        themes.registerGroup(GroupId, {
            name: 'Importados',
            description: 'Temas e pacotes de fontes legados',
        })

        const { themes: savedThemes, fonts } = await storage.get()
        for (const [url, theme] of Object.entries(savedThemes ?? {}))
            registerSaved(url, () => registerLegacyTheme(url, theme))
        for (const [url, { pack, files }] of Object.entries(fonts ?? {}))
            registerSaved(url, () => registerLegacyFontPack(url, pack, files))
    },
    SettingsComponent: ({ api }) => <Settings.default api={api} />,
})

const authorNames = (authors: unknown) =>
    Array.isArray(authors)
        ? authors
              .map(author => author?.name)
              .filter(Boolean)
              .join(', ')
        : undefined

function registerSaved(name: string, register: () => void) {
    try {
        register()
    } catch (error) {
        nativeLoggingHook(`Tema importado inválido (${name}): ${error}`, 2)
    }
}

function registerLegacyTheme(url: string, theme: LegacyTheme) {
    themes.registerTheme(GroupId, url, {
        name: theme.name,
        description: theme.description ?? authorNames(theme.authors),
        getColors: () => legacyThemeColors(theme),
        background: legacyThemeBackground(theme),
    })
}

function registerLegacyFontPack(
    url: string,
    pack: LegacyFontPack,
    files: Record<string, string>,
) {
    themes.registerFontPack(GroupId, url, {
        name: pack.name,
        description: pack.description,
        families: legacyFontFamilies(files),
    })
}

async function fetchJson(url: string) {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok)
        throw new Error(
            `A requisição falhou com o status ${res.status}: ${url}`,
        )
    return res.json()
}

export async function importLegacyTheme(url: string) {
    const theme = parseLegacyTheme(await fetchJson(url))
    registerLegacyTheme(url, theme)
    await storage.set({ themes: { [url]: theme } })
}

export async function importLegacyFontPack(url: string) {
    const pack = parseLegacyFontPack(await fetchJson(url))
    const dir = fontPackDirOf(url)
    const files: Record<string, string> = {}

    await Promise.all(
        Object.entries(pack.main).map(async ([name, fileUrl]) => {
            const path = `${dir}/${name}${fontFileExtensionOf(fileUrl)}`
            const res = await fetch(fileUrl)
            if (!res.ok)
                throw new Error(
                    `A requisição falhou com o status ${res.status}: ${fileUrl}`,
                )
            await writeBinaryFile(path, await res.arrayBuffer())
            files[name] = path
        }),
    )

    registerLegacyFontPack(url, pack, files)
    await storage.set({ fonts: { [url]: { pack, files } } })
}

export async function removeLegacyImport(
    kind: 'themes' | 'fonts',
    url: string,
) {
    if (!storage) throw new Error(`${manifest.name} não está em execução`)

    const current = await storage.get()
    const { [url]: _, ...rest } = current[kind] ?? {}
    await storage.set({ ...current, [kind]: rest }, true)

    if (kind === 'fonts') await rm(fontPackDirOf(url))
}

async function writeBinaryFile(path: string, data: ArrayBuffer) {
    const { DocumentsDirPath } = FileModule.getConstants()
    if (!path.startsWith(`${DocumentsDirPath}/`))
        throw new Error(`Caminho fora da pasta de documentos: ${path}`)

    await FileModule.writeFile(
        'documents',
        path.slice(DocumentsDirPath.length + 1),
        toBase64(data),
        'base64',
    )
}

function toBase64(data: ArrayBuffer) {
    const bytes = new Uint8Array(data)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(binary)
}

function fontPackDirOf(url: string) {
    let hash = 0
    for (let i = 0; i < url.length; i++)
        hash = (Math.imul(hash, 31) + url.charCodeAt(i)) | 0

    return `${pluginStorageDirFor(manifest.id)}/fonts/${(hash >>> 0).toString(16)}`
}
