import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { messageUtil } from './modules'
import { ApplicationCommandInputType, ApplicationCommandType } from './types'
import type { ApplicationCommand } from './types'

let commands: ApplicationCommand[] = []
const patches = new Set<() => void>()

export function getCommands() {
    return commands
}

export function patchCommands() {
    const unsubscribe = getModules(
        withProps('getBuiltInCommands'),
        commandsModule => {
            const unpatchGetBuiltInCommands = instead(
                commandsModule,
                'getBuiltInCommands',
                (args, orig) => {
                    const res = orig.apply(commandsModule, args)
                    const commandType = args[0]

                    return res.concat(
                        commands
                            .filter(c => {
                                if (Array.isArray(commandType)) {
                                    return commandType.includes(c.type)
                                }
                                return c.type === commandType
                            })
                            .filter(c => {
                                return !c.shouldHide?.()
                            }),
                    )
                },
            )

            patches.add(unpatchGetBuiltInCommands)
        },
    )

    patches.add(unsubscribe)
}

export function unpatchCommands() {
    for (const unpatch of patches) unpatch()
    patches.clear()
}

export function registerCommand(command: ApplicationCommand): () => void {
    const unsubscribe = getModules(
        withProps('getBuiltInCommands'),
        commandsModule => {
            let builtInCommands: ApplicationCommand[]
            try {
                builtInCommands = commandsModule.getBuiltInCommands(
                    ApplicationCommandType.CHAT,
                    true,
                    false,
                )
            } catch {
                builtInCommands = commandsModule.getBuiltInCommands(
                    Object.values(ApplicationCommandType),
                    true,
                    false,
                )
            }

            builtInCommands.sort(
                (a: ApplicationCommand, b: ApplicationCommand) =>
                    parseInt(b.id!, 10) - parseInt(a.id!, 10),
            )
            const lastCommand = builtInCommands[builtInCommands.length - 1]

            command.id = (parseInt(lastCommand.id!, 10) - 1).toString()

            command.shouldHide
            command.applicationId ??= '-1'
            command.type ??= ApplicationCommandType.CHAT
            command.inputType = ApplicationCommandInputType.BUILT_IN
            command.displayName ??= command.name
            command.untranslatedName ??= command.name
            command.displayDescription ??= command.description
            command.untranslatedDescription ??= command.description

            if (command.options)
                for (const opt of command.options) {
                    opt.displayName ??= opt.name
                    opt.displayDescription ??= opt.description
                }

            instead(command, 'execute', (args, orig) => {
                const run = async () => {
                    const ret = await orig.apply(command, args)
                    if (ret && typeof ret === 'object') {
                        messageUtil.sendMessage(args[1].channel.id, ret)
                    }
                }

                run().catch(error =>
                    nativeLoggingHook(
                        `O comando ${command.name} falhou: ${getErrorStack(error)}`,
                        2,
                    ),
                )
            })

            commands.push(command)
        },
    )

    return () => {
        unsubscribe()
        commands = commands.filter(({ id }) => id !== command.id)
    }
}
