import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import {
    DefaultSettings,
    shouldSkipFileWarning,
    shouldSkipLinkAlert,
} from './decisions'
import SettingsComponent from './settings'
import type { Settings } from './decisions'

interface LinkAlertOptions {
    url: string
    isProtocol?: boolean
    onConfirm(): unknown
    onCancel(): unknown
    trustUrl(): unknown
}

interface LinkAlertModule {
    default?: { show(options: LinkAlertOptions): unknown }
}

interface SuspiciousDownloadModule {
    isSuspiciousDownload?(url: string): string | null
}

const LinkAlertPath =
    'modules/masked_link/MaskedLinkModalActionCreators.native.tsx'

const SuspiciousDownloadPath =
    'modules/suspicious_downloads/SuspiciousDownloadUtils.tsx'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        const settings = () => ({ ...DefaultSettings, ...jsonStorage.cache })

        const notFound = (what: string) =>
            plugin.reportError(`Não foi possível encontrar ${what} do Discord`)

        cleanup(
            getModuleWithImportedPath<LinkAlertModule>(
                LinkAlertPath,
                module => {
                    const actions = module.default
                    if (typeof actions?.show !== 'function')
                        return notFound('o aviso de links')

                    cleanup(
                        instead(actions, 'show', (args, original) => {
                            const [options] = args
                            if (
                                typeof options?.onConfirm === 'function' &&
                                shouldSkipLinkAlert(
                                    settings(),
                                    options.isProtocol,
                                )
                            ) {
                                try {
                                    options.onConfirm()
                                    return
                                } catch (error) {
                                    plugin.reportError(
                                        `Não foi possível abrir o link direto: ${getErrorStack(error)}`,
                                    )
                                }
                            }
                            return Reflect.apply(original, actions, args)
                        }),
                    )
                },
            ),
            getModuleWithImportedPath<SuspiciousDownloadModule>(
                SuspiciousDownloadPath,
                module => {
                    if (typeof module.isSuspiciousDownload !== 'function')
                        return notFound('o aviso de arquivos suspeitos')

                    cleanup(
                        instead(
                            module as Required<SuspiciousDownloadModule>,
                            'isSuspiciousDownload',
                            (args, original) =>
                                shouldSkipFileWarning(settings())
                                    ? null
                                    : Reflect.apply(original, module, args),
                        ),
                    )
                },
            ),
        )
    },
    SettingsComponent,
})
