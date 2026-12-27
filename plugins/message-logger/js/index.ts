import { Dispatcher } from '@huecord/discord/common/flux'
import { getJsonStorage, pluginStoragePathFor } from '@huecord/json-storage'
import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { patchChannelActionSheet, patchMessageActionSheet } from './actionsheet'
import {
    interceptMessages,
    resetLogs,
    restoreHistory,
    saveHistory,
} from './logger'
import { clearDimmed } from './native'
import { createSaver } from './persistence'
import { styleRow } from './rows'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { SavedHistory } from './history'
import type { GenerateArgs, RowManager } from './rows'
import type { Settings } from './shared'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: { load: true, default: DefaultSettings },
    start({ cleanup, jsonStorage: storage, plugin }) {
        const settings = (): Settings => ({
            ...DefaultSettings,
            ...(storage.cache as Partial<Settings> | undefined),
        })

        const reportError = (what: string) => (error: unknown) =>
            plugin.reportError(`${what}: ${getErrorStack(error)}`)

        const saver = createSaver({
            file: getJsonStorage<SavedHistory>(
                pluginStoragePathFor(plugin.manifest.id, 'history.json'),
            ),
            enabled: () => settings().keepHistory,
            save: saveHistory,
            restore: restoreHistory,
        })

        const onAppState = (payload: object) => {
            const { state } = payload as { state?: string }
            if (state !== 'active') void saver.flush()
        }

        const stopLogging = interceptMessages({
            settings,
            onChange: saver.schedule,
            onError: reportError('Não foi possível registrar a mensagem'),
        })

        void saver
            .load()
            .catch(reportError('Não foi possível ler o histórico salvo'))

        Dispatcher.subscribe('APP_STATE_UPDATE', onAppState)
        cleanup(
            ...stopLogging,
            () => {
                Dispatcher.unsubscribe('APP_STATE_UPDATE', onAppState)
                void saver.flush()
                saver.dispose()
                resetLogs()
                clearDimmed()
            },
            storage.subscribe(saver.schedule),
            patchMessageActionSheet(
                reportError('Não foi possível adicionar as ações de mensagem'),
            ),
            patchChannelActionSheet(
                reportError('Não foi possível adicionar as ações de canal'),
            ),
            getModules(
                withName<{ prototype: RowManager }>('RowManager'),
                ({ prototype }) => {
                    cleanup(
                        instead(
                            prototype,
                            'generate',
                            function (args, original) {
                                const row = original.apply(this, args)

                                try {
                                    styleRow(
                                        row,
                                        args[0],
                                        (args: GenerateArgs) =>
                                            original.call(this, args),
                                    )
                                } catch (error) {
                                    reportError(
                                        'Não foi possível estilizar a mensagem registrada',
                                    )(error)
                                }

                                return row
                            },
                        ),
                    )
                },
            ),
        )
    },
    SettingsComponent,
})
