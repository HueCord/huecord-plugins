import { isAppId } from './activity'
import type { ActivityType } from './activity'

export type VisibilityProblem = 'invisible' | 'share' | 'listening'

const Playing = 0
const Listening = 2

export function visibilityProblems(state: {
    enabled: boolean
    type: ActivityType
    appId: string
    showCurrentGame: boolean
    status: string
}): VisibilityProblem[] {
    if (!state.enabled) return []
    if (state.status === 'invisible') return ['invisible']

    const hasApp = isAppId(state.appId)
    if (state.type === Listening && !hasApp) return ['listening']
    if ((hasApp || state.type === Playing) && !state.showCurrentGame)
        return ['share']
    return []
}
