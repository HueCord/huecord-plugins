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
                    title="Correção de áudio Bluetooth"
                    content="Este plugin só funciona no Android."
                    actions={
                        <AlertActionButton variant="primary" text="Entendi" />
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
            plugin.reportError('Módulo AudioManager não encontrado')
            plugin.disable()
            return
        }

        cleanup(instead(audioManager, 'setCommunicationModeOn', noop))
    },
})
