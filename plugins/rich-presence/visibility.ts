export type VisibilityProblem = 'invisible' | 'share'

export function visibilityProblems(state: {
    enabled: boolean
    showCurrentGame: boolean
    status: string
}): VisibilityProblem[] {
    if (!state.enabled) return []
    if (state.status === 'invisible') return ['invisible']
    if (!state.showCurrentGame) return ['share']
    return []
}
