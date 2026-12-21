import { ActionSheetActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { cloneElement, isValidElement } from 'react'
import ServerInfoSheet from './sheet'
import type { ReactElement, ReactNode } from 'react'

interface SecondaryActionsProps {
    guild?: { id?: string }
}

interface GuildActionsModule {
    GuildActionSheetSecondaryActions?: (
        props: SecondaryActionsProps,
    ) => ReactNode
}

const ActionsPath =
    'modules/guild_action_sheet/native/components/GuildActionSheetActions.tsx'

const SheetKey = 'HueCordServerInfo'
const RowKey = 'huecord-server-info'

function openServerInfo(guildId: string) {
    ActionSheetActionCreators.hideActionSheet()
    ActionSheetActionCreators.openLazy(
        Promise.resolve({ default: ServerInfoSheet }),
        SheetKey,
        { guildId },
    )
}

function withInfoRow(result: ReactNode, guildId: string): ReactNode {
    const row = (
        <Design.ActionSheetRow
            key={RowKey}
            label="Informações do servidor"
            onPress={() => openServerInfo(guildId)}
        />
    )

    if (!isValidElement(result))
        return <Design.ActionSheetRow.Group>{row}</Design.ActionSheetRow.Group>

    const group = result as ReactElement<{ children?: ReactNode }>
    const children = group.props.children
    const list = Array.isArray(children)
        ? children
        : children == null
          ? []
          : [children]

    return cloneElement(group, undefined, ...list, row)
}

export default plugin({
    start({ cleanup, plugin }) {
        cleanup(
            getModuleWithImportedPath<GuildActionsModule>(
                ActionsPath,
                module => {
                    if (
                        typeof module.GuildActionSheetSecondaryActions !==
                        'function'
                    )
                        return plugin.reportError(
                            'Não foi possível encontrar o menu do servidor do Discord',
                        )

                    cleanup(
                        instead(
                            module as Required<GuildActionsModule>,
                            'GuildActionSheetSecondaryActions',
                            (args, original) => {
                                const result = Reflect.apply(
                                    original,
                                    undefined,
                                    args,
                                )
                                const guildId = args[0]?.guild?.id
                                if (!guildId) return result

                                try {
                                    return withInfoRow(result, guildId)
                                } catch (error) {
                                    plugin.reportError(
                                        `Não foi possível adicionar Informações do servidor: ${getErrorStack(error)}`,
                                    )
                                    return result
                                }
                            },
                        ),
                    )
                },
            ),
        )
    },
})
