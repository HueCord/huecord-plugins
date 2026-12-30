import { expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

const sent: unknown[][] = []
const logs: string[] = []
let canceled = 0
const module = {
    getBuiltInCommands: () => [{ id: '-10' }],
    sendBotMessage() {},
    sendMessage: (...args: unknown[]) => sent.push(args),
}

const host: Record<string, object> = {}

host['@huecord/modules/finders'] = {
    getModules(_: unknown, callback: (exports: unknown) => void) {
        callback(module)
        return () => canceled++
    },
}
host['@huecord/modules/finders/filters'] = { withProps() {} }
host['@huecord/patcher'] = {
    instead(parent: any, key: string, hook: any) {
        const original = parent[key]
        parent[key] = function (...args: unknown[]) {
            return hook.call(this, args, original)
        }
        return () => {}
    },
}
host['@huecord/utils/error'] = { getErrorStack: String }

const { patchCommands, registerCommand, unpatchCommands } = await loadWithHost(
    `${import.meta.dir}/../js/commands.ts`,
    host,
    { nativeLoggingHook: (text: string) => logs.push(text) },
)

const context = { channel: { id: '1' }, guild: null }
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

function commandOf(execute: () => any) {
    const command = {
        name: 'teste',
        description: 'teste',
        shouldHide: () => false,
        execute,
    }
    registerCommand(command as any)
    return command as any
}

test('manda a resposta do comando no canal', async () => {
    commandOf(() => ({ content: 'oi' })).execute([], context)
    await settle()
    expect(sent).toEqual([['1', { content: 'oi' }]])
})

test('comando com erro é registrado e não derruba o Discord', async () => {
    const broken = commandOf(() => {
        throw new Error('quebrou')
    })
    expect(() => broken.execute([], context)).not.toThrow()
    commandOf(() => Promise.reject(new Error('falhou'))).execute([], context)
    await settle()
    expect(logs).toHaveLength(2)
})

test('desligar cancela a espera pelo módulo de comandos', () => {
    canceled = 0
    patchCommands()
    unpatchCommands()
    expect(canceled).toBe(1)
})
