import { getAssetIdByName } from '@huecord/assets'
import { Design } from '@huecord/discord/design'
import { pluginSettings } from '..'
import { showErrorToast } from '../utils/toasts'

const { IconButton } = Design

const SettingsIcon = getAssetIdByName('SettingsIcon')!

export default function PluginSettingsButton({ plugin }: { plugin: string }) {
    if (!pluginSettings) return null

    return (
        <IconButton
            style={{ marginInlineEnd: 8 }}
            size="sm"
            variant="secondary"
            icon={SettingsIcon}
            accessibilityLabel="Configurações do plugin"
            onPress={() => {
                try {
                    pluginSettings.openPluginSettings(plugin)
                } catch (e) {
                    showErrorToast(e)
                }
            }}
        />
    )
}
