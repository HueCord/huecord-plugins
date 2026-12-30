import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { NetInfo } from '@huecord/externals/react-native-community'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { canUseOriginal, DefaultSettings, toOriginalQuality } from './quality'
import SettingsComponent from './settings'
import type { Settings } from './quality'

type OptimizedSrc = (
    src: string,
    width: number,
    height: number,
    format?: string | null,
) => string

interface ImageUtilsModule {
    default?: { getMobileOptimizedSrc?: OptimizedSrc }
    getMobileOptimizedSrc?: OptimizedSrc
}

const ImageUtilsPath = 'utils/native/ImageUtils.tsx'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        let connection: string | undefined
        let watchingConnection = false

        const watchConnection = () => {
            if (watchingConnection) return
            watchingConnection = true

            try {
                cleanup(
                    NetInfo.addEventListener(state => {
                        connection = state.type
                    }),
                )
                void NetInfo.fetch()
                    .then(state => {
                        connection = state.type
                    })
                    .catch(() => undefined)
            } catch (error) {
                plugin.reportError(
                    `Não foi possível ler o tipo de conexão: ${getErrorStack(error)}`,
                )
            }
        }

        const upgrade = (url: string) => {
            const settings = { ...DefaultSettings, ...jsonStorage.cache }
            if (settings.wifiOnly) watchConnection()
            if (!canUseOriginal(settings, connection)) return url
            return toOriginalQuality(url, settings)
        }

        const patchHolder = (holder: {
            getMobileOptimizedSrc?: OptimizedSrc
        }) => {
            if (typeof holder.getMobileOptimizedSrc !== 'function') return
            cleanup(
                instead(
                    holder as { getMobileOptimizedSrc: OptimizedSrc },
                    'getMobileOptimizedSrc',
                    (args, original) => {
                        const result = Reflect.apply(original, holder, args)
                        try {
                            return upgrade(result)
                        } catch {
                            return result
                        }
                    },
                ),
            )
        }

        cleanup(
            getModuleWithImportedPath<ImageUtilsModule>(
                ImageUtilsPath,
                module => {
                    const holders = [module.default, module].filter(
                        holder => holder?.getMobileOptimizedSrc,
                    )
                    if (!holders.length) {
                        plugin.reportError(
                            'Não foi possível encontrar o carregador de imagens do Discord',
                        )
                        return
                    }
                    for (const holder of holders) patchHolder(holder!)
                },
            ),
        )
    },
    SettingsComponent,
})
