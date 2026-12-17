import { createJob } from './runner'
import type { Job, JobEnd, JobKind } from './runner'

export interface TaskInfo {
    title: string
    noun: readonly [singular: string, plural: string]
}

export interface Task {
    info: TaskInfo
    job: Job
    channelId: string
}

export function createTasks() {
    let current: Task | null = null
    let isClosed = false
    let running: Promise<void> = Promise.resolve()
    const listeners = new Set<() => void>()
    let version = 0
    const notify = () => {
        version++
        for (const listener of listeners) listener()
    }

    return {
        current: () => current,
        version: () => version,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        start(
            kind: JobKind,
            info: TaskInfo,
            channelId: string,
            work: (job: Job) => Promise<JobEnd>,
            finish: (task: Task, end: JobEnd) => void,
        ) {
            if (current || isClosed) return false
            const job = createJob(kind)
            job.changed = notify
            const task: Task = { info, job, channelId }
            current = task
            running = (async () => {
                let end: JobEnd
                try {
                    end = await work(job)
                } catch {
                    end = 'error'
                }
                current = null
                notify()
                finish(task, end)
            })()
            notify()
            return true
        },
        stop() {
            if (!current) return false
            current.job.stopped = true
            notify()
            return true
        },
        closed: () => isClosed,
        close() {
            isClosed = true
            if (current) current.job.stopped = true
            notify()
        },
        idle: () => running,
    }
}

export type Tasks = ReturnType<typeof createTasks>
