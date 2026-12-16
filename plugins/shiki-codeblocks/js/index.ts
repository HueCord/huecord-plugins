import { Stores } from '@huecord/discord/flux'
import { JsonStorageUpdateMode } from '@huecord/json-storage'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { before } from '@huecord/patcher'
import { getRawAnsiBlocks, isAnsi, stripAnsi } from './ansi'
import { createHighlighter } from './highlighter'
import { clearHighlights, putHighlights, setOpenOnTap } from './native'
import SettingsComponent from './settings'
import { getThemes } from './themes'
import type { DiscordModules } from '@huecord/discord/types'
import type { Highlight } from './highlighter'
import type { ThemeName } from './themes'

export interface Settings {
    dark: ThemeName
    light: ThemeName
    openOnTap: boolean
}

export const DefaultSettings: Settings = {
    dark: 'github-dark-default',
    light: 'github-light-default',
    openOnTap: true,
}

interface ChatListCommands {
    updateRows(ref: unknown, data: { rows: unknown[] }): void
    clearRows(ref: unknown): void
    scrollToBottom(ref: unknown): void
}

interface CodeBlockNode {
    type: 'codeBlock'
    lang: string
    content: string
}

type ThemeStore = DiscordModules.Flux.Store<{
    theme: 'light' | 'dark' | 'darker' | 'midnight'
}>

const MemoCapacity = 256

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: { load: true, default: DefaultSettings },
    start({ cleanup, jsonStorage, plugin }) {
        const memo = new Map<string, Highlight | null>()
        const highlight = createHighlighter()
        let reported = false

        const settings = () =>
            (jsonStorage.cache as Partial<Settings> | undefined) ??
            DefaultSettings
        const syncOpenOnTap = () =>
            setOpenOnTap(settings().openOnTap ?? DefaultSettings.openOnTap)

        clearHighlights()
        syncOpenOnTap()
        cleanup(clearHighlights)

        cleanup(
            jsonStorage.subscribe((update, mode) => {
                syncOpenOnTap()
                if (
                    mode !== JsonStorageUpdateMode.Load &&
                    ('dark' in update || 'light' in update)
                )
                    plugin.requireReload()
            }),
        )

        const prepare = (rows: unknown[]) => {
            const type =
                (Stores.ThemeStore as ThemeStore).theme === 'light'
                    ? 'light'
                    : 'dark'
            const stored = settings()[type]
            const theme =
                stored && stored in getThemes() ? stored : DefaultSettings[type]

            const keys = new Set<string>()
            const blocks: Highlight[] = []
            for (const row of rows) {
                const nodes: CodeBlockNode[] = []
                collectCodeBlocks(row, nodes)
                if (!nodes.length) continue

                const raw = nodes.some(node => isAnsi(node.lang))
                    ? getRawAnsiBlocks(row)
                    : undefined

                for (const { lang, content } of nodes) {
                    const source =
                        (isAnsi(lang) && raw?.get(stripAnsi(content))) ||
                        content

                    const key = `${theme}\0${lang.trim()}\0${source}`
                    if (keys.has(key)) continue
                    keys.add(key)

                    let result = memo.get(key)
                    if (result === undefined)
                        result = highlight(lang, source, theme)
                    else memo.delete(key)

                    memo.set(key, result)
                    if (memo.size > MemoCapacity)
                        memo.delete(memo.keys().next().value!)
                    if (result)
                        blocks.push(
                            source === content
                                ? result
                                : { ...result, content },
                        )
                }
            }

            if (blocks.length) putHighlights(blocks)
        }

        cleanup(
            getModules(
                withProps<ChatListCommands>(
                    'updateRows',
                    'clearRows',
                    'scrollToBottom',
                ),
                commands => {
                    cleanup(
                        before(commands, 'updateRows', args => {
                            try {
                                const rows = args[1]?.rows
                                if (Array.isArray(rows)) prepare(rows)
                            } catch (e) {
                                if (!reported) plugin.reportError(e)
                                reported = true
                            }
                            return args
                        }),
                    )
                },
            ),
        )
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
    SettingsComponent,
})

function collectCodeBlocks(value: unknown, out: CodeBlockNode[]) {
    if (Array.isArray(value)) {
        for (const item of value) collectCodeBlocks(item, out)
        return
    }

    if (!value || typeof value !== 'object') return

    const node = value as Partial<CodeBlockNode>
    if (
        node.type === 'codeBlock' &&
        typeof node.lang === 'string' &&
        typeof node.content === 'string'
    ) {
        out.push(node as CodeBlockNode)
        return
    }

    for (const key in value)
        collectCodeBlocks((value as Record<string, unknown>)[key], out)
}
