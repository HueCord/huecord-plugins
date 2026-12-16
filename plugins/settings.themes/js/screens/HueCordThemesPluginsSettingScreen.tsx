import { pluginSettings } from '..'
import { RouteNames, Setting } from '../constants'
import { isThemePlugin } from '../utils/plugins'

interface Props {
    navigation: { navigate(route: string): void }
}

export default function HueCordThemesPluginsSettingScreen({
    navigation,
}: Props) {
    const PluginsPage = pluginSettings.PluginsPage
    if (!PluginsPage) return null

    return (
        <PluginsPage
            match={isThemePlugin}
            onBrowse={() =>
                navigation.navigate(RouteNames[Setting.HueCordThemesBrowse])
            }
        />
    )
}
