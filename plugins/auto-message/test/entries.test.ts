import { describe, expect, test } from 'bun:test'
import {
    draftOf,
    draftProblem,
    dueEntry,
    emptyDraft,
    intervalText,
    MaxFailures,
    parseChannelId,
    parseInterval,
    saveDraft,
    settle,
    statusOf,
    toggle,
} from '../entries'
import { placeFrom } from '../places'
import { createScheduler } from '../scheduler'
import type { Entry, Outcome } from '../entries'

const Now = 1_800_000_000_000
const Channel = '123456789012345678'

const entry = (change: Partial<Entry> = {}): Entry => ({
    id: 'a',
    userId: '1',
    channelId: Channel,
    guildId: '9',
    place: '#geral',
    text: 'oi',
    intervalMinutes: 60,
    enabled: true,
    nextAt: Now,
    failures: 0,
    problem: null,
    ...change,
})

describe('fields', () => {
    test('reads links, mentions and IDs', () => {
        expect(
            parseChannelId(`https://discord.com/channels/9/${Channel}/1`),
        ).toBe(Channel)
        expect(parseChannelId(`<#${Channel}>`)).toBe(Channel)
        expect(parseChannelId(` ${Channel} `)).toBe(Channel)
        expect(parseChannelId('geral')).toBeNull()
    })

    test('refuses intervals that are too short, long or broken', () => {
        expect(parseInterval('5')).toBe(5)
        for (const value of ['4', '', '7,5', 'abc', '99999'])
            expect(parseInterval(value)).toBeNull()
    })

    test('writes the interval in words', () => {
        expect([60, 120, 1440, 90].map(intervalText)).toEqual([
            '1 hora',
            '2 horas',
            '1 dia',
            '90 minutos',
        ])
    })
})

describe('drafts', () => {
    const place = { channelId: Channel, guildId: '9', name: '#geral' }

    test('explains what is missing', () => {
        expect(draftProblem(emptyDraft())).toContain('canal')
        expect(draftProblem(emptyDraft(place))).toContain('mensagem')
        expect(draftProblem({ ...emptyDraft(place), text: 'oi' })).toBeNull()
    })

    test('creates, edits and never sends right after saving', () => {
        const [created] = saveDraft(
            [],
            { ...emptyDraft(place), text: ' oi ' },
            '1',
            Now,
        )
        expect(created).toMatchObject({ text: 'oi', enabled: true })
        expect(created!.nextAt).toBeGreaterThanOrEqual(Now + 3_600_000)

        const edited = saveDraft(
            [created!],
            { ...draftOf(created!), text: 'tchau' },
            '1',
            Now,
        )
        expect(edited).toHaveLength(1)
        expect(edited[0]).toMatchObject({ id: created!.id, text: 'tchau' })
    })
})

describe('schedule', () => {
    test('picks the oldest due entry of the current account', () => {
        const entries = [
            entry({ id: 'later', nextAt: Now + 1 }),
            entry({ id: 'off', enabled: false }),
            entry({ id: 'other', userId: '2', nextAt: 0 }),
            entry({ id: 'due', nextAt: Now - 5 }),
        ]
        expect(dueEntry(entries, '1', Now)?.id).toBe('due')
        expect(dueEntry(entries, '3', Now)).toBeUndefined()
    })

    test('a long absence leads to a single send', () => {
        const sent = settle(
            { kind: 'sent' },
            Now,
        )(entry({ nextAt: Now - 86_400_000 }))
        expect(sent.nextAt).toBeGreaterThan(Now)
    })

    test('stops when refused and after repeated failures', () => {
        expect(
            settle({ kind: 'refused', reason: 'x' }, Now)(entry()).enabled,
        ).toBe(false)
        let current = entry()
        for (let i = 0; i < MaxFailures; i++) {
            expect(current.enabled).toBe(true)
            current = settle({ kind: 'failed', reason: 'x' }, Now)(current)
        }
        expect(current.enabled).toBe(false)
        expect(toggle(true, Now)(current)).toMatchObject({
            enabled: true,
            failures: 0,
            problem: null,
        })
    })

    test('describes each state', () => {
        expect(statusOf(entry({ nextAt: Now + 90_000 }), '1', Now)).toBe(
            'Próximo envio em 2 min',
        )
        expect(statusOf(entry(), '2', Now)).toBe('Criada em outra conta')
        expect(
            statusOf(entry({ enabled: false, problem: 'x' }), '1', Now),
        ).toBe('Parou: x')
    })
})

describe('scheduler', () => {
    function setup(
        outcome: Outcome,
        change: { user?: string; online?: boolean } = {},
    ) {
        let entries = [entry(), entry({ id: 'b' })]
        const sent: string[] = []
        const scheduler = createScheduler({
            entries: () => entries,
            save: next => {
                entries = next
            },
            send: async ({ id }) => {
                sent.push(id)
                return outcome
            },
            userId: () => change.user ?? '1',
            isConnected: () => change.online ?? true,
            now: () => Now,
        })
        return { scheduler, sent, entries: () => entries }
    }

    test('sends one entry per tick and never two at once', async () => {
        const { scheduler, sent } = setup({ kind: 'sent' })
        await Promise.all([scheduler.tick(), scheduler.tick()])
        expect(sent).toEqual(['a'])
        await scheduler.tick()
        await scheduler.tick()
        expect(sent).toEqual(['a', 'b'])
    })

    test('stays quiet offline, in another account and after closing', async () => {
        for (const change of [{ online: false }, { user: '2' }]) {
            const { scheduler, sent } = setup({ kind: 'sent' }, change)
            await scheduler.tick()
            await scheduler.sendNow('a')
            expect(sent).toEqual([])
        }
        const { scheduler, sent } = setup({ kind: 'sent' })
        scheduler.close()
        await scheduler.tick()
        expect(sent).toEqual([])
    })
})

describe('places', () => {
    test('names channels and refuses the ones without chat', () => {
        expect(
            placeFrom(
                { id: '1', guild_id: '9', name: 'geral', type: 0 },
                'Casa',
            ),
        ).toEqual({ channelId: '1', guildId: '9', name: '#geral em Casa' })
        expect(placeFrom({ id: '1', type: 1 }, undefined)?.name).toBe(
            'Conversa privada',
        )
        expect(placeFrom({ id: '1', type: 4 }, undefined)).toBeNull()
        expect(
            placeFrom({ id: '10871635972190210', type: 1 }, undefined),
        ).toBeNull()
    })
})
