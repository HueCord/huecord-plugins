import { expect, test } from 'bun:test'
import { createRegistry } from '../registry'
import { followShortcuts } from '../shortcuts'
import type { SettingsShortcut } from '../shortcuts'

const admin = {
    id: 'admin',
    icon: 'ShieldUserIcon',
    label: 'Administração',
    route: 'Tela',
    order: 90,
}

function setup() {
    const registry = createRegistry()
    const listeners = new Set<() => void>()
    const opened: string[] = []
    let shortcuts: SettingsShortcut[] = []
    const stop = followShortcuts(
        {
            getSettingsShortcuts: () => shortcuts,
            subscribeSettingsShortcuts(listener) {
                listeners.add(listener)
                return () => listeners.delete(listener)
            },
        },
        { add: registry.add, open: route => opened.push(route) },
    )
    const set = (next: SettingsShortcut[]) => {
        shortcuts = next
        for (const listener of listeners) listener()
    }
    const ids = () => registry.list().map(button => button.id)
    return { registry, opened, stop, set, ids, listeners }
}

test('mostra o atalho enquanto o mod oferece e abre a tela dele', () => {
    const { registry, opened, set, ids } = setup()
    expect(ids()).toEqual([])
    set([admin])
    expect(ids()).toEqual(['admin'])
    registry.list()[0]!.onPress()
    expect(opened).toEqual(['Tela'])
    set([])
    expect(ids()).toEqual([])
})

test('parar tira os botões e deixa de escutar', () => {
    const { stop, set, ids, listeners } = setup()
    set([admin])
    stop()
    expect(ids()).toEqual([])
    expect(listeners.size).toBe(0)
})

test('mod antigo, sem atalhos, não quebra', () => {
    const registry = createRegistry()
    followShortcuts({}, { add: registry.add, open: () => {} })()
    expect(registry.list()).toEqual([])
})
