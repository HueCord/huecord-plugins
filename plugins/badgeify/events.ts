import type { Game } from './games'

export interface GameSession {
    game: Game
    ms: number
    endsAt: number
}

export interface ScienceEvent {
    type: string
    properties: Record<string, unknown>
}

export function createUuid(random: () => number) {
    return () =>
        'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
            const value = Math.floor(random() * 16)
            return (char === 'x' ? value : (value & 3) | 8).toString(16)
        })
}

export interface Launch {
    launchId: string
    signature: string
    heartbeatId: string
}

export const createLaunch = (uuid: () => string): Launch => ({
    launchId: uuid(),
    signature: uuid(),
    heartbeatId: uuid(),
})

export function createEventBuilder(
    { signature, heartbeatId }: Launch,
    uuid: () => string,
) {
    let sequence = 0

    const common = (at: number) => ({
        client_track_timestamp: at,
        client_heartbeat_session_id: heartbeatId,
        event_sequence_number: ++sequence,
        launch_signature: signature,
        client_app_state: 'focused',
        client_send_timestamp: at,
        game_detection_enabled: true,
        game_metadata: null,
    })

    const heartbeat = (
        { id, name, exe }: Game,
        sessionId: string,
        at: number,
        tracked: number,
        final: boolean,
    ): ScienceEvent => ({
        type: 'running_game_heartbeat',
        properties: {
            ...common(at),
            game_id: id,
            game_name: name,
            game_executable: exe,
            initial_heartbeat: !final,
            final_heartbeat: final,
            game_session_id: sessionId,
            duration_tracked_ms: tracked,
            rtc_connection_id: null,
            media_session_id: null,
        },
    })

    const launch = ({ id, name, exe }: Game, at: number): ScienceEvent => ({
        type: 'launch_game',
        properties: {
            ...common(at),
            game: name,
            game_id: id,
            verified: true,
            elevated: false,
            is_launcher: false,
            game_platform: 'desktop',
            detection_method: 'verified_game',
            is_overlay_enabled: false,
            is_overlay_game_enabled: true,
            is_overlay_game_source: 'OOP_DEFAULT_DATABASE',
            fullscreen_type: 'UNKNOWN',
            hardware_display_count: 1,
            overlay_method: 'Disabled',
            activity_status_enabled: true,
            activity_status_shared_guilds: [],
            current_user_status: 'online',
            executable_path: exe,
            voice_channel_id: null,
            voice_channel_type: null,
            voice_channel_bitrate: null,
            voice_channel_guild_id: null,
            hidden_by_distributor: false,
            client_performance_cpu: null,
            client_performance_memory: null,
            cpu_core_count: null,
            accessibility_features: 0,
            rendered_locale: 'pt-BR',
            client_rtc_state: null,
        },
    })

    return ({ game, ms, endsAt }: GameSession): ScienceEvent[] => {
        const sessionId = uuid()
        const startedAt = endsAt - ms
        return [
            heartbeat(game, sessionId, startedAt, 0, false),
            launch(game, startedAt),
            heartbeat(game, sessionId, endsAt, ms, true),
        ]
    }
}
