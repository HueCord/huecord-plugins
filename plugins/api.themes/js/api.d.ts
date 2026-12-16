import type { ThemesApi } from '@huecord/themes-api/types'

declare module '@huecord/plugins/types' {
    interface PreInitPluginApi<
        O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
    > {
        themes: ThemesApi
    }
}
