import type { EntryKind } from '@huecord/themes-api/store'
import type {
    PluginMatch,
    PluginSettingsApi,
} from '@huecord/types/plugins/settings.plugins'

const KindPrefix: Partial<Record<EntryKind, string>> = {
    iconPacks: 'huecord.icons.',
    emojiPacks: 'huecord.emojis.',
}

export function matchOf(kind: EntryKind): PluginMatch | undefined {
    const prefix = KindPrefix[kind]
    if (!prefix) return
    return plugin => plugin.id.startsWith(prefix)
}

export type DownloadApi = Required<
    Pick<PluginSettingsApi, 'listAvailable' | 'installAndStart'>
>

export function downloadSupported(
    api: Partial<PluginSettingsApi> | undefined,
): api is DownloadApi {
    return (
        typeof api?.listAvailable === 'function' &&
        typeof api.installAndStart === 'function'
    )
}

export function formatSize(bytes: number | undefined) {
    if (bytes === undefined) return
    return `${(bytes / 1_048_576).toFixed(1).replace('.', ',')} MB`
}

export interface DownloadDeps {
    installAndStart(id: string): Promise<void>
    packsOf(plugin: string): { group: string; id: string }[]
    select(plugin: string, group: string, id: string): Promise<void>
}

export type DownloadResult = { ok: true } | { ok: false; message: string }

export async function downloadAndSelect(
    plugin: string,
    deps: DownloadDeps,
): Promise<DownloadResult> {
    try {
        await deps.installAndStart(plugin)
        const [pack] = deps.packsOf(plugin)
        if (pack) await deps.select(plugin, pack.group, pack.id)
        return { ok: true }
    } catch (e) {
        return {
            ok: false,
            message: `Não foi possível baixar: ${e instanceof Error ? e.message : String(e)}`,
        }
    }
}
