/// <reference types="@huecord/themes-api/hidden" />
/// <reference types="@huecord/types/plugins/settings.plugins" />

import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { onSettingsModulesLoaded } from '@huecord/discord/modules/settings'
import { ReactNavigationNative } from '@huecord/externals/react-navigation'
import { lookupGeneratedIconComponent } from '@huecord/utils/discord'
import { RouteNames, Setting } from './constants'
import { isThemePlugin } from './utils/plugins'
import type { PluginApi, PreInitPluginApi } from '@huecord/plugins/types'

export let themesInternal: PreInitPluginApi['themesInternal']
export let pluginSettings: PluginApi['pluginSettings']

interface Settings {
    guideShownAt?: number
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
    },
    preInit({ themesInternal: internal }) {
        themesInternal = internal
    },
    start({ cleanup, pluginSettings: settings, plugin }) {
        pluginSettings = settings
        settings.claimPlugins(isThemePlugin)
        cleanup(
            onSettingsModulesLoaded(() => {
                import('./register').then(({ default: register }) =>
                    cleanup(register()),
                )
            }),
        )

        if (plugin.startedLate) {
            ToastActionCreators.open('HUECORD_THEMES_GUIDE', {
                icon: lookupGeneratedIconComponent('LightbulbIcon'),
                text: (
                    <Design.Text variant="text-md/normal" color="text-strong">
                        Agora você pode acessar:{' \n'}
                        <Design.Text variant="text-md/bold">
                            Configurações &gt; HueCord &gt; Temas
                        </Design.Text>
                    </Design.Text>
                ),
                duration: 10000,
            })
        }
    },
    SettingsComponent: () => {
        const navigation = ReactNavigationNative.useNavigation()
        navigation.replace(RouteNames[Setting.HueCordThemes])

        return (
            <Design.Text>
                Esta página não deveria existir. :clueless:
            </Design.Text>
        )
    },
})
