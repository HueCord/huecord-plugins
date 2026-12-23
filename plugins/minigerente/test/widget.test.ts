import { describe, expect, test } from 'bun:test'
import { createTasks } from '../tasks'
import { percentOf, progressText, statusText } from '../text'
import { createWidget } from '../widget'
import type { Job } from '../runner'

const info = {
    title: 'Apagando mensagens',
    noun: ['mensagem apagada', 'mensagens apagadas'] as const,
}

function startTask(tasks: ReturnType<typeof createTasks>) {
    let finish = () => {}
    let job!: Job
    tasks.start(
        'msgs',
        info,
        current => {
            job = current
            return new Promise(resolve => {
                finish = () => resolve(null)
            })
        },
        () => {},
    )
    return { finish: () => finish(), job }
}

describe('createWidget', () => {
    test('aparece com a tarefa, some ao ocultar e volta ao mostrar', () => {
        const tasks = createTasks()
        const widget = createWidget(tasks)
        expect(widget.visible()).toBeNull()
        startTask(tasks)
        expect(widget.visible()).not.toBeNull()
        widget.hide()
        expect(widget.visible()).toBeNull()
        widget.show()
        expect(widget.visible()).not.toBeNull()
    })

    test('ocultar vale só para a tarefa atual', async () => {
        const tasks = createTasks()
        const widget = createWidget(tasks)
        const first = startTask(tasks)
        widget.hide()
        first.finish()
        await tasks.idle()
        startTask(tasks)
        expect(widget.visible()).not.toBeNull()
    })

    test('avisa ao ocultar e quando a tarefa anda', () => {
        const tasks = createTasks()
        const widget = createWidget(tasks)
        let calls = 0
        const unsubscribe = widget.subscribe(() => calls++)
        const { job } = startTask(tasks)
        const before = calls
        job.changed()
        widget.hide()
        expect(calls).toBe(before + 2)
        unsubscribe()
        job.changed()
        widget.show()
        expect(calls).toBe(before + 2)
    })
})

test('textos do progresso', () => {
    const tasks = createTasks()
    const { job } = startTask(tasks)
    const task = tasks.current()!
    expect(percentOf(task)).toBeNull()
    job.ok = 3
    expect(progressText(task)).toBe('3 mensagens apagadas até agora')
    job.total = 40
    job.done = 10
    expect(percentOf(task)).toBe(25)
    expect(progressText(task)).toBe('10 de 40')
    expect(statusText(task)).toBe('Apagando mensagens: 10 de 40.')
    job.stopped = true
    expect(progressText(task)).toBe('10 de 40 · parando')
})
