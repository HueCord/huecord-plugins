import { getAssetIdByName } from '@huecord/assets'
import { Design } from '@huecord/discord/design'
import { pluginSettings } from '..'
import { showErrorToast } from '../utils/toasts'

const { IconButton } = Design

const CircleInformationIcon = getAssetIdByName('CircleInformationIcon')!

export default function PluginInfoButton({ plugin }: { plugin: string }) {
    if (!pluginSettings) return null

    return (
        <IconButton
            style={{ marginInlineEnd: 8 }}
            size="sm"
            variant="secondary"
            icon={CircleInformationIcon}
            accessibilityLabel="Informações do plugin"
            onPress={() => {
                try {
                    pluginSettings.showPluginOptionsSheet(plugin)
                } catch (e) {
                    showErrorToast(e)
                }
            }}
        />
    )
}
