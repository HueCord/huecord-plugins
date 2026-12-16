import { ActionSheetActionCreatorsModuleId } from '@huecord/discord/actions'
import { ImportTrackerModuleId } from '@huecord/discord/common/import-tracker'
import { getModules, lookupModule } from '@huecord/modules/finders'
import { withDependencies, withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { proxify } from '@huecord/utils/proxy'
import type { PluginApi } from '@huecord/plugins/types'
import type { Channel, Message, User } from '@vencord/discord-types'

type MessageActionSheetProps = {
    actionSheetSource?: string
    canAddNewReactions: boolean
    channel: Channel
    message: Message
    user: User
}

type MessageActionSheetUtils = {
    showLongPressMessageActionSheet: (props: MessageActionSheetProps) => void
}

let MessageActionSheetUtils: MessageActionSheetUtils = proxify(() => {
    const [module] = lookupModule(
        withProps<MessageActionSheetUtils>(
            'showLongPressMessageActionSheet',
        ).and(
            withDependencies([
                ActionSheetActionCreatorsModuleId,
                null,
                null,
                ImportTrackerModuleId,
            ]),
        ),
    )

    if (module) return (MessageActionSheetUtils = module)
})!

export function patchSearchListRow({ cleanup }: PluginApi) {
    cleanup(
        getModules(withProps('SearchListRow'), SearchListRowModule => {
            cleanup(
                instead(
                    SearchListRowModule!.SearchListRow,
                    'type',
                    ([props], original) => {
                        const ret = original(props)

                        if (typeof props.label === 'string') return ret

                        const { message, channel } = props.label.props as {
                            message: Message
                            channel: Channel
                        }

                        if (!message) return ret

                        const user = message.author

                        const actionSheetConfig: MessageActionSheetProps = {
                            canAddNewReactions: true,
                            channel,
                            message,
                            user,
                        }

                        ret.props.onLongPress = () => {
                            MessageActionSheetUtils.showLongPressMessageActionSheet(
                                actionSheetConfig,
                            )
                        }

                        return ret
                    },
                ),
            )
        }),
    )
}

export function patchMessageActionSheet({ cleanup, unscoped }: PluginApi) {
    const { ActionSheetPatcher } = unscoped

    cleanup(
        ActionSheetPatcher.registerPropsPatch<MessageActionSheetProps>(
            'MessageLongPressActionSheet',
            config => {
                if (config.actionSheetSource === 'Preview') {
                    config.actionSheetSource = undefined
                    config.canAddNewReactions = true
                }
            },
        ),
    )
}
