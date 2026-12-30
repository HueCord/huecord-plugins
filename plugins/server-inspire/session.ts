import { InspireError, inspireServer } from './runner'
import type { Deps, FailureReason, Progress, Request, Result } from './runner'

export type State =
    | { status: 'idle' }
    | { status: 'running'; progress: Progress; stopping: boolean }
    | { status: 'done'; result: Result }
    | { status: 'failed'; reason: FailureReason | 'unknown' }

type Environment = Omit<Deps, 'isStopped' | 'onProgress'>

export function createSession(
    environment: Environment,
    currentUserId: () => string | undefined,
) {
    let state: State = { status: 'idle' }
    let stopped = false
    let closed = false
    const listeners = new Set<() => void>()

    const set = (next: State) => {
        state = next
        for (const listener of listeners) listener()
    }

    return {
        get: () => state,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        async start(request: Request): Promise<State> {
            if (closed || state.status === 'running') return state
            stopped = false
            const progress: Progress = { phase: 'reading', done: 0, total: 0 }
            set({ status: 'running', progress, stopping: false })

            try {
                const result = await inspireServer(request, {
                    ...environment,
                    isStopped: () =>
                        stopped || currentUserId() !== request.userId,
                    onProgress: next =>
                        set({
                            status: 'running',
                            progress: next,
                            stopping: stopped,
                        }),
                })
                set({ status: 'done', result })
            } catch (error) {
                set({
                    status: 'failed',
                    reason:
                        error instanceof InspireError
                            ? error.reason
                            : 'unknown',
                })
            }
            return state
        },
        stop() {
            if (state.status !== 'running') return
            stopped = true
            set({ ...state, stopping: true })
        },
        dismiss() {
            if (state.status !== 'running') set({ status: 'idle' })
        },
        close() {
            closed = true
            stopped = true
        },
    }
}

export type Session = ReturnType<typeof createSession>
