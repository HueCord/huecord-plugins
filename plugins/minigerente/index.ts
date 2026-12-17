import { ToastActionCreators } from '@huecord/discord/actions'
import { Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { createCommands } from './commands'
import { confirm } from './confirm'
import { instance } from './instance'
import { createRestApi } from './rest'
import { createTasks } from './tasks'
import Screen from './ui/Screen'
import type { Command, CommandArg, CommandContext } from './commands'
import type { NativeHttp } from './rest'

interface CommandsLib {
    commands: { registerCommand(command: object): () => void }
    modules: {
        messageUtil?: {
            sendBotMessage(channelId: string, content: string): void
        }
    }
}

type UserStore = { getCurrentUser(): { id: string } | undefined }

let http: NativeHttp | undefined
let unregisters: (() => void)[] = []

function nativeHttp() {
    http ??= (
        lookupModule(withProps('HTTP', 'post'))[0] as
            | { HTTP: NativeHttp }
            | undefined
    )?.HTTP
    if (!http) throw new Error('Módulo HTTP do Discord não encontrado')
    return http
}

const toApplicationCommand = (
    command: Command,
    onError: (ctx: CommandContext, error: unknown) => void,
) => ({
    name: command.name,
    displayName: command.name,
    description: command.description,
    displayDescription: command.description,
    applicationId: '-1',
    inputType: 1,
    type: 1,
    shouldHide: () => false,
    options: command.options?.map(option => ({
        ...option,
        displayName: option.name,
        displayDescription: option.description,
    })),
    execute(args: CommandArg[] | undefined, ctx: CommandContext) {
        command.execute(args ?? [], ctx).catch(error => onError(ctx, error))
    },
})

export default plugin({
    start(api) {
        const lib = (api as unknown as { commands: CommandsLib }).commands
        const rest = createRestApi(nativeHttp)
        const tasks = createTasks()
        const say = (channelId: string, text: string) =>
            lib.modules.messageUtil?.sendBotMessage(channelId, text)

        const commands = createCommands({
            api: () => rest,
            env: {
                sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
                random: Math.random,
            },
            userId: () =>
                (
                    Stores.UserStore as unknown as UserStore | undefined
                )?.getCurrentUser()?.id,
            confirm,
            say,
            toast: (text, variant) =>
                ToastActionCreators.open('MINIGERENTE_RESULT', {
                    text,
                    variant,
                }),
            tasks,
        })

        instance.tasks = tasks
        instance.commands = commands.map(({ name, description }) => ({
            name,
            description,
        }))
        unregisters = commands.map(command =>
            lib.commands.registerCommand(
                toApplicationCommand(command, (ctx, error) => {
                    api.plugin.reportError(error)
                    say(
                        ctx.channel.id,
                        `Algo deu errado: ${error instanceof Error ? error.message : String(error)}`,
                    )
                }),
            ),
        )
    },
    stop() {
        instance.tasks?.close()
        instance.tasks = undefined
        instance.commands = []
        for (const unregister of unregisters) unregister()
        unregisters = []
    },
    SettingsComponent: Screen,
})
