import { beforeEach, expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

type Payload = { userId?: string }

const reads: string[] = []
let typing: ((payload: Payload) => Payload | undefined) | undefined

const host: Record<string, object> = {}

host['@huecord/discord/flux'] = {
    onFluxEventDispatched(_: string, patch: typeof typing) {
        typing = patch
        return () => {}
    },
    Stores: {
        get MessageStore() {
            reads.push('MessageStore')
            return { getMessage: () => undefined }
        },
        RelationshipStore: {
            isBlocked: (id: string) => id === 'bloqueado',
            isIgnored: () => false,
        },
    },
}
host['@huecord/json-storage'] = {
    JsonStorageUpdateMode: { Load: 2 },
}
const ChatManager = {
    prototype: { createRow: (_: unknown) => 'linha' as unknown },
}
host['@huecord/modules/finders'] = {
    getModules(_: unknown, callback: (exports: unknown) => void) {
        callback(ChatManager)
        return () => {}
    },
}
host['@huecord/modules/finders/filters'] = { withName() {} }
host['@huecord/patcher'] = {
    instead(parent: any, key: string, hook: any) {
        const original = parent[key]
        parent[key] = function (...args: unknown[]) {
            return hook.call(this, args, original)
        }
        return () => {}
    },
}
host['./settings'] = { default: () => null }

const { default: options } = await loadWithHost(
    `${import.meta.dir}/../index.ts`,
    host,
)

const storage: { cache: any; subscribe(): () => void } = {
    cache: undefined,
    subscribe: () => () => {},
}

options.start({
    cleanup() {},
    jsonStorage: storage,
    plugin: { requireReload() {} },
})

beforeEach(() => {
    storage.cache = undefined
})

test('não lê a MessageStore quando o chat é carregado', () =>
    expect(reads).toEqual([]))

test('funciona com configurações vazias ou antigas', () => {
    expect(typing!({ userId: 'bloqueado' })).toBeUndefined()
    expect(typing!({ userId: 'amigo' })).toEqual({ userId: 'amigo' })
    storage.cache = { typing: true }
    expect(typing!({ userId: 'bloqueado' })).toBeUndefined()
})

test('grupo de mensagens sem conteúdo continua aparecendo', () => {
    expect(ChatManager.prototype.createRow({ type: 2 })).toBe('linha')
    expect(ChatManager.prototype.createRow({ type: 6, content: [] })).toBe(
        'linha',
    )
})
