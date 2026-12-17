import { pluginSettings } from '..'
import { isThemePlugin } from '../utils/plugins'

export default function HueCordThemesBrowseSettingScreen() {
    const BrowsePage = pluginSettings.BrowsePage
    if (!BrowsePage) return null

    return (
        <BrowsePage
            match={isThemePlugin}
            empty={
                'Nenhum tema disponível.\nParece que você chegou ao fim da lista, de algum jeito!'
            }
        />
    )
}
