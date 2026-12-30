import { beforeEach, expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

const listeners = new Set<(state: { type: string }) => void>()
let subscriptions = 0
let optimized: ((args: string[], original: () => string) => string) | undefined

const host: Record<string, object> = {}

host['@huecord/externals/react-native-community'] = {
    NetInfo: {
        addEventListener(listener: (state: { type: string }) => void) {
            subscriptions++
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        fetch: () => new Promise(() => {}),
    },
}
host['@huecord/discord/utils/modules/finders'] = {
    getModuleWithImportedPath(_: string, callback: (module: any) => void) {
        callback({ getMobileOptimizedSrc() {} })
        return () => {}
    },
}
host['@huecord/patcher'] = {
    instead(_: object, __: string, hook: typeof optimized) {
        optimized = hook
        return () => {}
    },
}
host['@huecord/utils/error'] = { getErrorStack: String }
host['./settings'] = { default: () => null }

const { default: options } = await loadWithHost(
    `${import.meta.dir}/../index.ts`,
    host,
)

const url = 'https://media.discordapp.net/attachments/1/2/a.png?width=10'
const cleanups: (() => void)[] = []

function start(settings: object) {
    options.start({
        cleanup: (...fns: any[]) => void cleanups.push(...fns),
        jsonStorage: { cache: settings },
        plugin: { reportError() {} },
    })
}

beforeEach(() => {
    for (const fn of cleanups.splice(0)) fn()
    subscriptions = 0
})

test('não abre o módulo de rede ao iniciar nem quando não precisa', () => {
    start({ wifiOnly: false })
    expect(subscriptions).toBe(0)
    expect(optimized!([], () => url)).not.toContain('width')
    expect(subscriptions).toBe(0)
})

test('só no Wi-Fi: passa a acompanhar a rede na primeira imagem', () => {
    start({ wifiOnly: true })
    expect(subscriptions).toBe(0)
    expect(optimized!([], () => url)).toBe(url)
    expect(subscriptions).toBe(1)
    for (const listener of listeners) listener({ type: 'wifi' })
    expect(optimized!([], () => url)).not.toContain('width')
    expect(subscriptions).toBe(1)
    for (const fn of cleanups.splice(0)) fn()
    expect(listeners.size).toBe(0)
})
