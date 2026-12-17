import { describe, expect, test } from 'bun:test'
import { accountWarning, canAutoStart } from '../block'

const now = Date.parse('2026-12-17T12:00:00Z')
const standing = (
    state: number,
    questSuspendedUntil: number | null = null,
) => ({
    state,
    label: state >= 500 ? 'Suspensa' : state >= 400 ? 'Em risco' : 'Tudo certo',
    blocked: state >= 400,
    questSuspendedUntil,
})

describe('accountWarning', () => {
    test('conta em dia não mostra aviso', () =>
        expect(
            accountWarning(
                {
                    blockedUntil: null,
                    standing: standing(100),
                    suspended: false,
                },
                now,
            ),
        ).toBeNull())

    test('suspensão de missões tem prioridade', () =>
        expect(
            accountWarning(
                {
                    blockedUntil: null,
                    standing: standing(200),
                    suspended: true,
                },
                now,
            ),
        ).toMatchObject({
            level: 'critical',
            title: 'Missões suspensas nesta conta',
        }))

    test('suspensão com data mostra até quando', () =>
        expect(
            accountWarning(
                {
                    blockedUntil: null,
                    standing: standing(200, Date.UTC(2026, 11, 21, 3)),
                    suspended: false,
                },
                now,
            )?.text,
        ).toContain('21/12'))

    test('conta em risco ou suspensa avisa', () => {
        expect(
            accountWarning(
                {
                    blockedUntil: null,
                    standing: standing(400),
                    suspended: false,
                },
                now,
            ),
        ).toMatchObject({
            level: 'critical',
            title: 'Conta em risco',
        })
        expect(
            accountWarning(
                {
                    blockedUntil: null,
                    standing: standing(500),
                    suspended: false,
                },
                now,
            )?.title,
        ).toBe('Conta suspensa')
    })

    test('bloqueio temporário de inscrição é um alerta', () =>
        expect(
            accountWarning(
                {
                    blockedUntil: Date.parse('2026-12-18T15:00:00Z'),
                    standing: null,
                    suspended: false,
                },
                now,
            ),
        ).toMatchObject({
            level: 'warning',
            title: 'Novas missões bloqueadas por enquanto',
        }))
})

describe('canAutoStart', () => {
    const free = {
        blockedUntil: null,
        standing: standing(100),
        suspended: false,
    }

    test('conta livre pode começar qualquer missão', () =>
        expect(canAutoStart(free, false, now)).toBe(true))

    test('suspensa ou em risco nunca começa', () => {
        expect(canAutoStart({ ...free, suspended: true }, true, now)).toBe(
            false,
        )
        expect(
            canAutoStart({ ...free, standing: standing(400) }, true, now),
        ).toBe(false)
        expect(
            canAutoStart(
                { ...free, standing: standing(200, now + 1000) },
                true,
                now,
            ),
        ).toBe(false)
    })

    test('bloqueio de inscrição só impede missões novas', () => {
        const blocked = { ...free, blockedUntil: now + 1000 }
        expect(canAutoStart(blocked, true, now)).toBe(true)
        expect(canAutoStart(blocked, false, now)).toBe(false)
    })
})
