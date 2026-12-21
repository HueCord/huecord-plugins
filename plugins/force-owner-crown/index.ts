import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { visibleOwnerId } from './owner'
import type { OwnedGuild } from './owner'

interface GuildUtils {
    getGuildVisualOwnerId(guild: OwnedGuild | null | undefined): unknown
}

export default plugin({
    start({ cleanup, plugin }) {
        if (plugin.startedLate) {
            plugin.requireReload()
            return
        }

        cleanup(
            getModules(
                withProps<GuildUtils>('getGuildVisualOwnerId'),
                GuildUtils => {
                    cleanup(
                        instead(
                            GuildUtils,
                            'getGuildVisualOwnerId',
                            ([guild]) => visibleOwnerId(guild),
                        ),
                    )
                },
            ),
        )
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
})
