export interface Settings {
    mute: boolean
    deaf: boolean
}

export interface VoiceState {
    selfMute: boolean
    selfDeaf: boolean
}

export interface LocalVoiceState {
    getNextState(change?: unknown): VoiceState
    update(change?: unknown): unknown
}

export const DefaultSettings: Settings = { mute: false, deaf: false }

export function disguise<State extends VoiceState>(
    state: State,
    { mute, deaf }: Settings,
): State {
    if (!mute && !deaf) return state
    return {
        ...state,
        selfMute: true,
        selfDeaf: state.selfDeaf || deaf,
    }
}

export function describe({ mute, deaf }: Settings) {
    if (deaf)
        return 'Os outros veem você mutado e com o áudio desativado. Você continua ouvindo, e seu microfone segue ligado se você não mutar de verdade.'
    if (mute)
        return 'Os outros veem você mutado. Seu microfone segue ligado se você não mutar de verdade: cuidado com o que fala.'
    return 'Desligado. Os outros veem o estado real do seu microfone e do seu áudio.'
}
