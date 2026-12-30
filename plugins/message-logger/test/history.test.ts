import { describe, expect, test } from 'bun:test'
import { createHistory, MaxAgeMs, MaxLogs } from '../js/history'
import { sentAt } from '../js/messages'
import { DefaultSettings } from '../js/shared'
import type { Page } from '../js/history'
import type { MessageRecord, RawMessage } from '../js/messages'
import type { Settings } from '../js/shared'

const Base = 1_400_000_000_000_000_000n
const id = (n: number) => String(Base + (BigInt(n) << 22n) * 60_000n)

const raw = (
    n: number,
    content = `mensagem ${n}`,
    extra: Partial<RawMessage> = {},
): RawMessage => ({
    id: id(n),
    channel_id: 'canal',
    content,
    author: { id: 'ana' },
    attachments: [],
    edited_timestamp: null,
    type: 0,
    ...extra,
})

const record = (
    n: number,
    content = `mensagem ${n}`,
    extra: Partial<MessageRecord> = {},
): MessageRecord => ({
    id: id(n),
    channel_id: 'canal',
    content,
    state: 'SENT',
    flags: 0,
    author: { id: 'ana', username: 'ana', globalName: 'Ana' },
    attachments: [],
    ...extra,
})

const page = (messages: RawMessage[], extra: Partial<Page> = {}): Page => ({
    channelId: 'canal',
    messages,
    hasMoreBefore: true,
    hasMoreAfter: false,
    complete: true,
    ...extra,
})

function setup(change: Partial<Settings> = {}) {
    const settings = { ...DefaultSettings, ...change }
    const clock = { now: 1_800_000_000_000 }
    const marked: string[] = []
    const history = createHistory({
        settings: () => settings,
        selfId: () => 'eu',
        now: () => clock.now,
        onMark: id => marked.push(id),
    })
    const contents = (n: number) =>
        history.get(id(n))?.edits.map(edit => edit.content) ?? []
    return { history, settings, clock, marked, contents }
}

const ids = (messages: RawMessage[]) => messages.map(m => m.id)
const reopened = (from: ReturnType<typeof setup>) => {
    const next = setup()
    next.history.restore(JSON.parse(JSON.stringify(from.history.save())))
    return next
}

describe('edições', () => {
    test('guarda o texto antigo com o canal aberto', () => {
        const { history, contents, marked } = setup()
        history.update(raw(1, 'depois'), record(1, 'antes'))
        expect(contents(1)).toEqual(['antes'])
        expect(marked).toEqual([id(1)])
    })

    test('guarda o texto antigo mesmo com o canal fechado', () => {
        const { history, contents } = setup()
        history.remember(raw(1, 'antes'))
        history.update(raw(1, 'depois'))
        history.update(raw(1, 'fim'))
        expect(contents(1)).toEqual(['antes', 'depois'])
    })

    test('atualização sem mudar o texto não vira edição', () => {
        const { history } = setup()
        history.remember(raw(1, 'igual'))
        history.update(raw(1, 'igual', { embeds: [{}] }))
        history.update({ id: id(1), channel_id: 'canal' })
        expect(history.get(id(1))).toBeUndefined()
    })

    test('percebe a edição feita com o Discord fechado', () => {
        const { history, contents } = setup()
        const edited = raw(2, 'depois', {
            edited_timestamp: '2026-12-26T10:00:00Z',
        })
        history.mergePage(page([edited, raw(1)]), [
            record(1),
            record(2, 'antes'),
        ])
        expect(contents(2)).toEqual(['antes'])
        history.mergePage(page([edited, raw(1)]), [record(2, 'antes')])
        expect(contents(2)).toEqual(['antes'])
    })
})

describe('apagadas', () => {
    test('editada e depois apagada mantém os dois registros', () => {
        const { history, contents } = setup()
        history.remember(raw(1, 'antes'))
        history.update(raw(1, 'depois'))
        expect(history.keepDeleted(id(1))).toBe(true)
        expect(history.get(id(1))).toMatchObject({
            deleted: true,
            message: { content: 'depois' },
        })
        expect(contents(1)).toEqual(['antes'])
    })

    test('volta para o lugar certo ao recarregar o canal', () => {
        const { history } = setup()
        for (const n of [1, 2, 3]) history.remember(raw(n))
        history.keepDeleted(id(2))
        const merged = history.mergePage(page([raw(3), raw(1)]))
        expect(ids(merged)).toEqual([id(3), id(2), id(1)])
    })

    test('continua depois de fechar e abrir o Discord', () => {
        const before = setup()
        before.history.remember(raw(2, 'antes'))
        before.history.update(raw(2, 'depois'))
        before.history.keepDeleted(id(2))

        const { history, contents } = reopened(before)
        const merged = history.mergePage(page([raw(3), raw(1)]))
        expect(merged[1]).toMatchObject({ id: id(2), content: 'depois' })
        expect(contents(2)).toEqual(['antes'])
    })

    test('percebe a que foi apagada com o Discord fechado', () => {
        const { history } = setup()
        const merged = history.mergePage(page([raw(3), raw(1)]), [
            record(1),
            record(2),
            record(3),
        ])
        expect(ids(merged)).toEqual([id(3), id(2), id(1)])
        expect(history.get(id(2))?.deleted).toBe(true)
    })

    test('percebe a última apagada, mas não uma que acabou de chegar', () => {
        const { history } = setup()
        const requestedAt = sentAt(id(5)) + 1_000
        history.mergePage(page([raw(3)], { requestedAt }), [
            record(3),
            record(4),
            record(5),
        ])
        expect(history.get(id(4))?.deleted).toBe(true)
        expect(history.get(id(5))).toBeUndefined()
    })

    test('fora do trecho carregado não marca nem coloca nada', () => {
        const { history } = setup()
        history.remember(raw(9))
        history.keepDeleted(id(9))
        const merged = history.mergePage(
            page([raw(5), raw(4)], { hasMoreAfter: true }),
            [record(1), record(8)],
        )
        expect(ids(merged)).toEqual([id(5), id(4)])
        expect(history.size()).toBe(1)
    })

    test('não perde a que fica entre duas páginas', () => {
        const { history } = setup()
        history.remember(raw(3))
        history.keepDeleted(id(3))
        history.mergePage(page([raw(5), raw(4)]))
        const older = history.mergePage(
            page([raw(2), raw(1)], { isBefore: true, hasMoreAfter: true }),
        )
        expect(ids(older)).toEqual([id(3), id(2), id(1)])
    })

    test('página parcial não marca ninguém como apagado', () => {
        const { history } = setup()
        const merged = history.mergePage(
            page([raw(3), raw(1)], { complete: false }),
            [record(2)],
        )
        expect(ids(merged)).toEqual([id(3), id(1)])
        expect(history.size()).toBe(0)
    })

    test('avisos do sistema e mensagens só para você ficam de fora', () => {
        const { history } = setup()
        history.mergePage(page([raw(4), raw(1)]), [
            record(2, '', { type: 7 }),
            record(3, 'só você', { flags: 1 << 6 }),
        ])
        expect(history.size()).toBe(0)
    })

    test('remover o registro não deixa a mensagem voltar', () => {
        const { history } = setup()
        history.remember(raw(2))
        history.keepDeleted(id(2))
        history.remove(id(2))
        const merged = history.mergePage(page([raw(3), raw(1)]))
        expect(ids(merged)).toEqual([id(3), id(1)])
    })
})

describe('sincronização em segundo plano', () => {
    test('segura as apagadas e guarda as editadas', () => {
        const { history, contents } = setup()
        history.remember(raw(1, 'antes'))
        history.remember(raw(2))
        const { changes, kept } = history.mergeChanges(
            {
                new_messages: [raw(3)],
                modified_messages: [raw(1, 'depois')],
                deleted_message_ids: [id(2), id(8)],
            },
            () => undefined,
        )
        expect(kept).toEqual([id(2)])
        expect(changes.deleted_message_ids).toEqual([id(8)])
        expect(contents(1)).toEqual(['antes'])
    })
})

describe('anexos', () => {
    const a = { id: 'a', filename: 'a.png' }
    const b = { id: 'b', filename: 'b.png' }

    test('anexo removido continua, inclusive ao reabrir', () => {
        const before = setup()
        before.history.remember(raw(1, 'x', { attachments: [a, b] }))
        const next = before.history.update(raw(1, 'x', { attachments: [a] }))
        expect(next.attachments).toEqual([a, b])

        const merged = reopened(before).history.mergePage(
            page([raw(1, 'x', { attachments: [a] })]),
        )
        expect(merged[0]!.attachments).toEqual([a, b])
    })
})

describe('opções e limites', () => {
    test('respeita o que está desligado ou ignorado', () => {
        const off = setup({ logDeletes: false, logEdits: false })
        off.history.remember(raw(1, 'antes'))
        off.history.update(raw(1, 'depois'))
        expect(off.history.keepDeleted(id(1))).toBe(false)
        expect(off.history.size()).toBe(0)

        const ignoring = setup({ ignoreBots: true, ignoreSelf: true })
        ignoring.history.remember(
            raw(1, 'robô', { author: { id: 'x', bot: true } }),
        )
        ignoring.history.remember(raw(2, 'minha', { author: { id: 'eu' } }))
        expect(ignoring.history.keepDeleted(id(1))).toBe(false)
        expect(ignoring.history.keepDeleted(id(2))).toBe(false)
    })

    test('descarta os registros antigos e os que passam do limite', () => {
        const { history, clock } = setup()
        history.remember(raw(1))
        history.keepDeleted(id(1))
        clock.now += MaxAgeMs + 1
        for (let n = 2; n < MaxLogs + 12; n++) {
            clock.now++
            history.remember(raw(n))
            history.keepDeleted(id(n))
        }
        const { logs } = history.save()
        expect(Object.keys(logs)).toHaveLength(MaxLogs)
        expect(logs[id(1)]).toBeUndefined()
        expect(logs[id(MaxLogs + 11)]).toBeDefined()
    })

    test('ignora registros estragados do arquivo salvo e continua funcionando', () => {
        const from = setup()
        from.history.remember(raw(1, 'antes'))
        from.history.update(raw(1, 'depois'))
        const good = from.history.save().logs[id(1)]
        const { history } = setup()
        history.restore({
            version: 1,
            logs: {
                [id(1)]: good,
                [id(2)]: null,
                [id(3)]: 'texto',
                [id(4)]: { ...good, edits: undefined },
            },
        } as never)
        expect(Object.keys(history.save().logs)).toEqual([id(1)])
        expect(history.inChannel('canal')).toEqual([id(1)])
    })

    test('ignora um arquivo salvo que não reconhece', () => {
        const { history } = setup()
        history.restore(undefined)
        history.restore({ version: 9 } as never)
        expect(history.size()).toBe(0)
    })
})
