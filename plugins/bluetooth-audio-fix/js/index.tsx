import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { getNativeModule } from '@huecord/modules/native'
import { instead } from '@huecord/patcher'
import { ReactNative } from '@huecord/react'
import { noop } from '@huecord/utils/callback'

const { AlertActionButton, AlertModal } = Design
const { Platform } = ReactNative

export default plugin({
    start({ cleanup, plugin }) {
        if (Platform.OS !== 'android') {
            AlertActionCreators.openAlert(
                'mxtiy.audiofix.unsupported-platform',
                <AlertModal
                    title="Bluetooth Audio Fix"
                    content="This plugin only works on Android."
                    actions={
                        <AlertActionButton variant="primary" text="Got it" />
                    }
                />,
            )
            plugin.disable()
            return
        }

        if (plugin.startedLate) {
            plugin.requireReload()
            return
        }

        const audioManager =
            getNativeModule('NativeAudioManagerModule') ??
            getNativeModule('RTNAudioManager')
        if (!audioManager) {
            plugin.reportError('AudioManager module not found')
            plugin.disable()
            return
        }

        cleanup(instead(audioManager, 'setCommunicationModeOn', noop))
    },
})
