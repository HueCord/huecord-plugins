import { afterEach, expect, mock, test } from 'bun:test'

type Found = (store: object) => void

const waiting = new Set<Found>()
const forced: string[] = []

mock.module('@huecord/discord/flux', () => ({
    Stores: new Proxy(
        {},
        {
            get(_, name) {
                forced.push(String(name))
                return undefined
            },
        },
    ),
    getStore(_: string, found: Found) {
        waiting.add(found)
        return () => waiting.delete(found)
    },
    onFluxEventDispatched: () => () => {},
}))

const { elapsedText, unwatch, watch } = await import('../tracker')

function rtcStore() {
    const listeners = new Set<() => void>()
    return {
        listeners,
        getChannelId: () => 'canal',
        getDuration: () => 65_000,
        addChangeListener: (listener: () => void) => listeners.add(listener),
        removeChangeListener: (listener: () => void) =>
            listeners.delete(listener),
    }
}

afterEach(unwatch)

test('espera o Discord carregar a chamada em vez de forçar', () => {
    watch()
    expect(forced).toEqual([])
    expect(elapsedText()).toBeNull()

    const store = rtcStore()
    for (const found of waiting) found(store)
    expect(store.listeners.size).toBe(1)
    expect(elapsedText()).toBe('00:01:05')

    unwatch()
    expect(store.listeners.size).toBe(0)
    expect(waiting.size).toBe(0)
})
