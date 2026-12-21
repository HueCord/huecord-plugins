import type { PluginCleanupApi } from '@huecord/plugins/types'
import type { Settings } from '../shared'

export interface PatchContext {
    cleanup: PluginCleanupApi
    enabled(place: keyof Settings): boolean
    report(place: string, error: unknown): void
}
