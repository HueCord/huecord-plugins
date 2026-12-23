import { describe, expect, test } from 'bun:test'
import { readProfile } from '../badges'
import { createEventBuilder, createLaunch, createUuid } from '../events'
import { pickGames, readCatalog } from '../games'
import { amountText, queueText, whenText } from '../text'

const win = (name: string, is_launcher = false) => ({
    os: 'win32',
    name,
    is_launcher,
})

describe('readProfile', () => {
    test('lê jogos, horas e casa', () => {
        const badges = {
            badges: [
                { badge_id: 21, info_label: '12 jogos' },
                { badge_id: 20, info_label: '1,250 hours' },
            ],
        }
        expect(readProfile({ public_flags: 128 }, badges)).toEqual({
            games: 12,
            hours: 1250,
            house: 2,
        })
        expect(
            readProfile({}, [{ badge_id: 20, info_label: '2.000 horas' }])
                .hours,
        ).toBe(2000)
    })

    test('usa o progresso quando não tem texto e zero quando não tem badge', () => {
        expect(
            readProfile(null, [{ badge_id: 21, progress: [{ current: 4 }] }]),
        ).toEqual({ games: 4, hours: 0, house: null })
        expect(readProfile({ public_flags: 0 }, null)).toEqual({
            games: 0,
            hours: 0,
            house: null,
        })
    })
})

describe('jogos', () => {
    const catalog = readCatalog([
        {
            id: '1',
            name: 'A',
            executables: [win('launcher.exe', true), win('a.exe')],
        },
        { id: '1', name: 'A de novo', executables: [win('a.exe')] },
        { id: '2', name: 'B', executables: [{ os: 'darwin', name: 'b' }] },
        { id: 'x', name: 'C', executables: [win('c.exe')] },
        { id: '3', name: 'D', executables: [win('d.exe')] },
        { id: '4', name: 'E' },
    ])

    test('fica só com jogos de Windows válidos e sem repetir', () => {
        expect(catalog).toEqual([
            { id: '1', name: 'A', exe: 'a.exe' },
            { id: '3', name: 'D', exe: 'd.exe' },
        ])
        expect(readCatalog({ error: true })).toEqual([])
    })

    test('prefere jogos novos e só repete quando pode', () => {
        const ids = (count: number, reuse: boolean, used: string[] = ['1']) =>
            pickGames(catalog, new Set(used), count, reuse).map(g => g.id)
        expect(ids(3, false)).toEqual(['3'])
        expect(ids(3, true)).toEqual(['3', '1', '1'])
        expect(ids(3, true, [])).toEqual(['1', '3', '1'])
    })
})

test('cada jogo vira início, abertura e fim da mesma sessão', () => {
    const uuid = createUuid(Math.random)
    expect(uuid()).toMatch(
        /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
    )
    const launch = createLaunch(uuid)
    const build = createEventBuilder(launch, uuid)
    const events = build(
        { game: { id: '1', name: 'A', exe: 'a.exe' }, ms: 60_000 },
        1_000_000,
    )
    const [first, open, last] = events.map(event => event.properties)
    expect(events.map(event => event.type)).toEqual([
        'running_game_heartbeat',
        'launch_game',
        'running_game_heartbeat',
    ])
    expect(first).toMatchObject({
        initial_heartbeat: true,
        duration_tracked_ms: 0,
        client_track_timestamp: 940_000,
        event_sequence_number: 1,
    })
    expect(open).toMatchObject({ game_id: '1', executable_path: 'a.exe' })
    expect(last).toMatchObject({
        final_heartbeat: true,
        duration_tracked_ms: 60_000,
        client_track_timestamp: 1_000_000,
        game_session_id: first!.game_session_id,
        launch_signature: launch.signature,
        event_sequence_number: 3,
    })
})

test('textos', () => {
    expect(amountText({ games: 1, hours: 2 })).toBe(
        '1 jogo diferente e 2 horas de jogo',
    )
    expect(whenText(90_000, 0)).toBe('em 2 minutos')
    expect(whenText(5 * 3_600_000, 0)).toBe('em 5 horas')
    const queue = {
        games: 0,
        hours: 10,
        paused: false,
        nextRunAt: 3_600_000,
        note: null,
    }
    expect(queueText(queue, null, 0)).toBe(
        'Falta enviar 10 horas de jogo. Continua sozinho em 1 hora, com o app aberto.',
    )
    expect(queueText({ ...queue, paused: true }, null, 0)).toBe(
        'Falta enviar 10 horas de jogo. Pausado.',
    )
    expect(queueText(queue, { done: 5, total: 10 }, 0)).toBe(
        'Enviando 5 de 10. Falta enviar 10 horas de jogo.',
    )
})
