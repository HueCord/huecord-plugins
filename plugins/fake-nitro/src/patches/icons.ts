import type { FakeNitroPluginContext } from '..'

export default function appIcons(api: FakeNitroPluginContext) {
    const {
        cleanup,
        unscoped: {
            modules: {
                finders: {
                    getModules,
                    filters: { withProps },
                },
            },
        },
    } = api

    cleanup(
        getModules(
            withProps<AppIconTypes>('MasterAppIconIds'),
            AppIconTypes => {
                const { FreemiumAppIconIds, MasterAppIconIds } = AppIconTypes

                AppIconTypes.FreemiumAppIconIds = MasterAppIconIds

                cleanup(() => {
                    AppIconTypes.FreemiumAppIconIds = FreemiumAppIconIds
                })
            },
        ),
        getModules(withProps<AppIconUtils>('getIcons'), AppIconUtils => {
            patchAppIconUtils(AppIconUtils, api)
        }),
    )
}

async function patchAppIconUtils(
    AppIconUtils: AppIconUtils,
    {
        cleanup,
        unscoped: {
            patcher: { after },
        },
    }: FakeNitroPluginContext,
) {
    const unlock = <T extends BasicAppIcon | undefined>(icon: T): T =>
        icon && { ...icon, isPremium: false }

    cleanup(
        after(AppIconUtils, 'getOfficialAlternateIcons', icons =>
            icons?.map(unlock),
        ),
        after(AppIconUtils, 'getLimitedAlternateIcons', icons =>
            icons?.map(unlock),
        ),
        after(AppIconUtils, 'getIconById', unlock),
    )
}

interface AppIconTypes {
    FreemiumAppIconIds: Record<string, string>
    MasterAppIconIds: Record<string, string>
}

interface BasicAppIcon {
    isPremium: boolean
}

interface AppIconUtils {
    getIcons(): BasicAppIcon[]
    getOfficialAlternateIcons(): BasicAppIcon[]
    getLimitedAlternateIcons(): BasicAppIcon[]
    getIconById(id: string): BasicAppIcon
}
