import { describe, expect, test } from 'bun:test'
import { AppId, buildActivity, DefaultSettings } from '../activity'
import type { Settings } from '../activity'

const base = (change: Partial<Settings> = {}): Settings => ({
    ...DefaultSettings,
    enabled: true,
    name: 'HueCord',
    ...change,
})

describe('buildActivity', () => {
    test('desligado ou sem nome não mostra nada', () => {
        expect(buildActivity(base({ enabled: false }), 0, {})).toBeNull()
        expect(buildActivity(base({ name: '   ' }), 0, {})).toBeNull()
    })

    test('monta o básico com o texto limpo', () => {
        expect(
            buildActivity(
                base({
                    name: '  HueCord ',
                    details: ' Jogando ',
                    state: '',
                    timer: 'none',
                }),
                0,
                {},
            ),
        ).toEqual({
            name: 'HueCord',
            type: 0,
            application_id: AppId,
            flags: 1,
            details: 'Jogando',
            timestamps: { start: expect.any(Number) },
        })
    })

    test('sem contar, o início fica no futuro e o Discord para em 0:00', () => {
        const now = Date.now()
        for (const type of [0, 2, 3] as const) {
            const activity = buildActivity(
                base({ type, timer: 'none' }),
                now,
                {},
            )
            expect(activity!.timestamps!.start).toBeGreaterThan(
                now + 30 * 24 * 60 * 60 * 1000,
            )
        }
    })

    test('competindo não leva tempo', () => {
        for (const timer of ['open', 'none'] as const)
            expect(
                buildActivity(base({ type: 5, timer }), 1_000, {}),
            ).not.toHaveProperty('timestamps')
    })

    test('corta textos longos no limite do Discord', () => {
        const activity = buildActivity(
            base({ name: 'a'.repeat(300), state: 'b'.repeat(300) }),
            0,
            {},
        )
        expect(activity?.name).toHaveLength(128)
        expect(activity?.state).toHaveLength(128)
    })

    test('usa o tipo e o tempo desde que ligou', () => {
        const activity = buildActivity(
            base({ type: 2, timer: 'open' }),
            1_000,
            {},
        )
        expect(activity?.type).toBe(2)
        expect(activity?.timestamps).toEqual({ start: 1_000 })
    })

    test('sempre usa o aplicativo do HueCord', () => {
        expect(AppId).toMatch(/^\d{17,20}$/)
        expect(buildActivity(base(), 0, {})?.application_id).toBe(AppId)
    })

    test('botões só com nome e link http válidos, no máximo dois', () => {
        const activity = buildActivity(
            base({
                buttons: [
                    { label: ' Site ', url: 'https://huecord.github.io' },
                    { label: 'Ruim', url: 'javascript:alert(1)' },
                    { label: '', url: 'https://a.com' },
                    { label: 'Três', url: 'http://b.com' },
                ],
            }),
            0,
            {},
        )
        expect(activity?.buttons).toEqual(['Site', 'Três'])
        expect(activity?.metadata).toEqual({
            button_urls: ['https://huecord.github.io', 'http://b.com'],
        })
    })

    test('uma imagem com problema não derruba a outra', () => {
        const settings = base({ largeText: ' Grande ', smallText: 'Pequena' })
        expect(
            buildActivity(settings, 0, { large: 'mp:a', small: 'mp:b' })
                ?.assets,
        ).toEqual({
            large_image: 'mp:a',
            large_text: 'Grande',
            small_image: 'mp:b',
            small_text: 'Pequena',
        })
        expect(buildActivity(settings, 0, { small: 'mp:b' })?.assets).toEqual({
            small_image: 'mp:b',
            small_text: 'Pequena',
        })
        expect(buildActivity(settings, 0, {})?.assets).toBeUndefined()
    })
})
