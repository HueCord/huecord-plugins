import { beforeEach, expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

const reads: string[] = []
const native: unknown[][] = []
const listeners = new Set<() => void>()
let until: string | null = null
let generate: ((row: any) => any) | undefined

const host: Record<string, object> = {}

host['@huecord/discord/common/tokens'] = {
    Tokens: {
        default: {
            colors: {},
            internal: { resolveSemanticColor: () => '#f00' },
        },
    },
}
host['@huecord/discord/flux'] = {
    Stores: {
        get ThemeStore() {
            reads.push('ThemeStore')
            return {
                theme: 'dark',
                addChangeListener: (fn: () => void) => listeners.add(fn),
                removeChangeListener: (fn: () => void) => listeners.delete(fn),
            }
        },
        GuildMemberStore: {
            getMember: () => ({ communicationDisabledUntil: until }),
        },
    },
}
host['@huecord/modules/finders'] = {
    getModules(_: unknown, callback: (exports: any) => void) {
        callback({ prototype: {} })
        return () => {}
    },
}
host['@huecord/modules/finders/filters'] = { withName: () => {} }
host['@huecord/patcher'] = {
    after(_: object, __: string, hook: (row: any) => any) {
        generate = hook
        return () => {}
    },
}
host['@huecord/utils/error'] = { getErrorStack: String }
host['@huecord/modules/native'] = {
    callNativeMethodSync: (...call: unknown[]) => native.push(call),
}
host['react-native'] = { processColor: () => 77 }

const { default: options } = await loadWithHost(
    `${import.meta.dir}/../js/index.ts`,
    host,
)

const cleanups: (() => void)[] = []

beforeEach(() => {
    for (const fn of cleanups.splice(0)) fn()
    reads.length = 0
    native.length = 0
    options.start({
        cleanup: (...fns: any[]) => void cleanups.push(...fns),
        plugin: { reportError() {} },
    })
})

const row = () => ({
    type: 1,
    message: { id: '1', guildId: '2', authorId: '3' },
})

test('não lê o tema ao iniciar o Discord', () => {
    expect(reads).toEqual([])
    expect(native).toEqual([])
})

test('manda as cores antes do primeiro castigo e só uma vez', () => {
    until = new Date(Date.now() + 60_000).toISOString()
    generate!(row())
    generate!(row())
    expect(native.map(call => call[0])).toEqual([
        'palmdevs.timeout.colors',
        'palmdevs.timeout.put',
        'palmdevs.timeout.put',
    ])
    expect(listeners.size).toBe(1)
    for (const fn of cleanups.splice(0)) fn()
    expect(listeners.size).toBe(0)
})
