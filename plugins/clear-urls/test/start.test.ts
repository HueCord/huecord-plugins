import { expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

type Found = (exports: any) => void

const waiting: { props: string[]; callback: Found }[] = []

const host: Record<string, object> = {}

host['@huecord/externals/react-native-clipboard'] = {
    Clipboard: new Proxy(
        {},
        {
            get() {
                throw new Error('módulo carregado antes da hora')
            },
        },
    ),
}
host['@huecord/discord/flux'] = {
    onFluxEventDispatched: () => () => {},
}
host['@huecord/modules/finders'] = {
    getModules(props: string[], callback: Found) {
        waiting.push({ props, callback })
        return () => {}
    },
}
host['@huecord/modules/finders/filters'] = {
    withName: (name: string) => [name],
    withProps: (...props: string[]) => props,
}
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
    `${import.meta.dir}/../index.tsx`,
    host,
)

const dirty = 'https://a.com/p?utm_source=x'
const clean = 'https://a.com/p'

const find = (exports: object, namespace: object = exports) => {
    for (const { props, callback } of waiting)
        if (props.every(prop => prop in exports)) callback(namespace)
}

test('inicia sem carregar módulos e limpa o que é copiado, enviado e editado', () => {
    options.start({
        cleanup() {},
        jsonStorage: { cache: { enabled: true, cleanOnCopy: true } },
    })

    let copied: unknown
    const Clipboard = { setString: (text: string) => (copied = text) }
    const clipboardModule = { default: Clipboard, useClipboard() {} }
    find(clipboardModule)
    Clipboard.setString(dirty)
    expect(copied).toBe(clean)

    const messages = {
        receiveMessage() {},
        sendMessage(_: string, message: { content: string }) {
            return this === messages && message.content
        },
        editMessage(_: string, __: string, message: { content: string }) {
            return this === messages && message.content
        },
    }
    find(messages)
    expect(messages.sendMessage('1', { content: dirty })).toBe(clean)
    expect(messages.editMessage('1', '2', { content: dirty })).toBe(clean)
})
