import { beforeEach, describe, expect, test } from 'bun:test'
import { loadWithHost } from './host'

type Hook = (args: any[]) => any[]
type Found = (exports: any) => void

let openLazy: Hook | undefined
let found: Found | undefined
const cleanups: (() => void)[] = []
const errors: unknown[] = []

const host: Record<string, object> = {}

host['@huecord/discord/actions'] = {
    ActionSheetActionCreators: new Proxy(
        {},
        {
            get() {
                throw new Error('módulo carregado antes da hora')
            },
        },
    ),
}
host['@huecord/modules/finders'] = {
    getModules(_: unknown, callback: Found) {
        found = callback
        return () => (found = undefined)
    },
}
host['@huecord/modules/finders/filters'] = {
    withProps: (...props: string[]) => props,
}
host['@huecord/patcher'] = {
    before(_: object, __: string, hook: Hook) {
        openLazy = hook
        return () => (openLazy = undefined)
    },
    after(parent: any, key: string, hook: (result: any) => any) {
        const original = parent[key]
        parent[key] = (...args: any[]) => hook(original(...args))
        return () => {}
    },
}
host['@huecord/utils/react'] = {
    findInReactFiber(tree: any, filter: (node: any) => boolean) {
        const queue = [tree]
        while (queue.length) {
            const node = queue.shift()
            if (filter(node)) return node
            if (node && typeof node === 'object')
                queue.push(...Object.values(node))
        }
    },
}

const { default: patcher, patchActionSheet } = await loadWithHost(
    `${import.meta.dir}/../js/patches/index.ts`,
    host,
)
const { findActionGroups } = await loadWithHost(
    `${import.meta.dir}/../js/patches/utils.ts`,
    host,
)

const cleanup = (...fns: any[]) => void cleanups.push(...fns)
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

function start() {
    patchActionSheet(cleanup as any, error => errors.push(error))
    found?.({ openLazy() {}, hideActionSheet() {} })
}

const sheetOf = (tree: any) => ({
    default: () => ({ type: () => tree }) as any,
})

beforeEach(() => {
    for (const fn of cleanups.splice(0)) fn()
    errors.length = 0
})

describe('patchActionSheet', () => {
    test('não carrega o módulo do Discord ao iniciar', () =>
        expect(() => patchActionSheet(cleanup as any, () => {})).not.toThrow())

    test('não repete as linhas quando a árvore é reaproveitada', async () => {
        const children: any[] = [{ props: { label: 'Original' } }]
        const module = sheetOf({ props: { spacing: 8, children } })
        cleanups.push(
            patcher.registerActionSheetPatch('Folha', tree => {
                tree.unshift({ props: { label: 'Nova' } } as any)
            }),
        )
        start()
        openLazy!([Promise.resolve(module), 'Folha', {}])
        await settle()

        const element = module.default()
        element.type()
        element.type()
        expect(children).toHaveLength(2)
    })

    test('um patch com erro não derruba a folha nem os outros patches', async () => {
        const children: any[] = []
        const module = sheetOf({ props: { spacing: 8, children } })
        cleanups.push(
            patcher.registerActionSheetPatch('Folha', () => {
                throw new Error('patch quebrado')
            }),
            patcher.registerActionSheetPatch('Folha', tree => {
                tree.push({ props: {} } as any)
            }),
            patcher.registerPropsPatch('Folha', () => {
                throw new Error('props quebradas')
            }),
        )
        start()
        openLazy!([Promise.resolve(module), 'Folha', {}])
        await settle()

        expect(() => module.default().type()).not.toThrow()
        expect(children).toHaveLength(1)
        expect(errors).toHaveLength(2)
    })

    test('aceita folha que falha ao carregar ou que vem como função', async () => {
        cleanups.push(patcher.registerActionSheetPatch('Folha', () => {}))
        start()
        openLazy!([Promise.reject(new Error('sem rede')), 'Folha', {}])
        await settle()
        expect(errors).toHaveLength(1)
        expect(() => openLazy!([() => {}, 'Folha', {}])).not.toThrow()
    })
})

describe('findActionGroups', () => {
    test('ignora filhos vazios e grupos que não são lista', () => {
        expect(
            findActionGroups({
                props: { children: [null, { props: null }] },
            } as any),
        ).toBeUndefined()
        expect(
            findActionGroups({
                props: { spacing: 8, children: { props: {} } },
            } as any),
        ).toBeUndefined()
    })
})
