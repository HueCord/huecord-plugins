import '@huecord/plugins/types'
import type ActionSheetPatcher from '../plugins/action-sheet-patcher/js/patches'

declare module '@huecord/plugins/types' {
    interface UnscopedPluginApi {
        ActionSheetPatcher: typeof ActionSheetPatcher
    }
}
