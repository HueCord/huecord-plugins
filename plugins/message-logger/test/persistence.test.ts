import { expect, test } from 'bun:test'
import { createSaver } from '../js/persistence'
import type { SavedHistory } from '../js/history'

function setup(enabled = true) {
    const writes: SavedHistory[] = []
    const restored: SavedHistory[] = []
    const saved: SavedHistory = { version: 1, logs: { a: {} as never } }
    const state = { enabled }
    const saver = createSaver({
        file: {
            get: async () => saved,
            set: async value => void writes.push(value),
        },
        enabled: () => state.enabled,
        save: () => saved,
        restore: value => restored.push(value),
        delayMs: 5,
    })
    return { saver, writes, restored, saved, state }
}

test('lê o que estava salvo e junta várias mudanças em uma gravação', async () => {
    const { saver, writes, restored, saved } = setup()
    await saver.load()
    expect(restored).toEqual([saved])
    saver.schedule()
    saver.schedule()
    await Bun.sleep(20)
    expect(writes).toEqual([saved])
})

test('não grava por cima antes de ler o arquivo', async () => {
    const { saver, writes } = setup()
    saver.schedule()
    await saver.flush()
    expect(writes).toEqual([])
    await saver.load()
    await saver.flush()
    expect(writes).toHaveLength(1)
})

test('desligado, não lê e limpa o arquivo', async () => {
    const { saver, writes, restored } = setup(false)
    await saver.load()
    expect(restored).toEqual([])
    saver.schedule()
    await saver.flush()
    expect(writes).toEqual([{ version: 1, logs: {} }])
})

test('desligado antes de terminar de ler, não restaura nem grava depois', async () => {
    const { saver, writes, restored } = setup()
    const loading = saver.load()
    saver.schedule()
    saver.dispose()
    await loading
    saver.schedule()
    await Bun.sleep(20)
    expect(restored).toEqual([])
    expect(writes).toEqual([])
})
