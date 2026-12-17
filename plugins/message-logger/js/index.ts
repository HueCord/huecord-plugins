import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { patchChannelActionSheet, patchMessageActionSheet } from './actionsheet'
import { interceptMessages, resetLogs } from './logger'
import { clearDimmed } from './native'
import { styleRow } from './rows'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { GenerateArgs, RowManager } from './rows'
import type { Settings } from './shared'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: { load: true, default: DefaultSettings },
    start({ cleanup, jsonStorage: storage, plugin }) {
        const settings = (): Settings => ({
            ...DefaultSettings,
            ...(storage.cache as Partial<Settings> | undefined),
        })

        cleanup(
            ...interceptMessages(settings),
            () => {
                resetLogs()
                clearDimmed()
            },
            patchMessageActionSheet(e =>
                plugin.reportError(
                    `Não foi possível adicionar as ações de mensagem: ${getErrorStack(e)}`,
                ),
            ),
            patchChannelActionSheet(e =>
                plugin.reportError(
                    `Não foi possível adicionar as ações de canal: ${getErrorStack(e)}`,
                ),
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
                                } catch (e) {
                                    plugin.reportError(
                                        `Não foi possível estilizar a mensagem registrada: ${getErrorStack(e)}`,
                                    )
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
