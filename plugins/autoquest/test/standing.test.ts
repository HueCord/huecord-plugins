import { describe, expect, test } from 'bun:test'
import { parseStanding } from '../standing'

const now = Date.parse('2026-12-17T12:00:00Z')

describe('parseStanding', () => {
    test('conta em dia', () =>
        expect(
            parseStanding(
                { account_standing: { state: 100 }, classifications: [] },
                now,
            ),
        ).toEqual({
            state: 100,
            label: 'Tudo certo',
            blocked: false,
            questSuspendedUntil: null,
        }))

    test('conta em risco ou suspensa bloqueia', () => {
        expect(
            parseStanding({ account_standing: { state: 400 } }, now),
        ).toMatchObject({ label: 'Em risco', blocked: true })
        expect(
            parseStanding({ account_standing: { state: 500 } }, now),
        ).toMatchObject({ label: 'Suspensa', blocked: true })
    })

    test('lê a suspensão de missões com a data em português ou inglês', () => {
        const pt = parseStanding(
            {
                account_standing: { state: 200 },
                classifications: [
                    {
                        actions: [
                            {
                                descriptions: [
                                    'Missões suspensas até 20 de dez. de 2026',
                                ],
                            },
                        ],
                    },
                ],
            },
            now,
        )
        expect(pt.questSuspendedUntil).toBe(Date.UTC(2026, 11, 21, 3))
        const en = parseStanding(
            {
                account_standing: { state: 200 },
                classifications: [
                    {
                        actions: [
                            {
                                descriptions: [
                                    'Quests suspended until Dec 20, 2026',
                                ],
                            },
                        ],
                    },
                ],
            },
            now,
        )
        expect(en.questSuspendedUntil).toBe(Date.UTC(2026, 11, 21, 3))
    })

    test('resposta quebrada não quebra', () =>
        expect(parseStanding(null, now)).toEqual({
            state: null,
            label: null,
            blocked: false,
            questSuspendedUntil: null,
        }))
})
