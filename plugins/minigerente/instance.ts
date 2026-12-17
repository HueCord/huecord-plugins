import type { Tasks } from './tasks'

export const instance: {
    tasks?: Tasks
    commands: { name: string; description: string }[]
} = { commands: [] }
