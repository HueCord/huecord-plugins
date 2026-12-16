import type { Plugin } from '@huecord/plugins/types'
import type * as store from './store'

declare module '@huecord/plugins/types' {
    interface PreInitPluginApi<
        O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
    > {
        themesInternal: {
            store: typeof store
            plugin: Plugin<any, any>
        }
    }
}
