import { getModules } from '@huecord/modules/finders'
import { after, before } from '@huecord/patcher'
import { React, ReactJSXRuntime } from '@huecord/react'
import { withExportColor } from './filters'
import type { GetModulesOptions } from '@huecord/modules/finders'
import type { ReactElement } from 'react'
import type { ColorInput, ElementFilter, ElementInfo } from './filters'

export interface FindElementsOptions {
    max?: number
    createElement?: boolean
    jsx?: boolean
}

export function findElements(
    filter: ElementFilter,
    callback: (info: ElementInfo) => void,
    options: FindElementsOptions = {},
): () => void {
    return watchElements(filter, callback, options)
}

export function findElement(
    filter: ElementFilter,
    callback: (info: ElementInfo) => void,
    options: Omit<FindElementsOptions, 'max'> = {},
): () => void {
    return findElements(filter, callback, { ...options, max: 1 })
}

export function patchElements(
    filter: ElementFilter,
    patch: (info: ElementInfo) => Record<string, any> | null | undefined,
    options: FindElementsOptions = {},
): () => void {
    let count = 0

    const shouldRun = () => options.max == null || count < options.max

    const handleJSX = (args: any[]) => {
        if (!shouldRun()) return args
        const info: ElementInfo = {
            type: args[0],
            props: args[1] ?? {},
            key: args[2],
            runtime: 'jsx',
        }
        if (!filter(info)) return args
        const next = patch(info)
        if (next && typeof next === 'object') {
            count++
            args[1] = next
        }
        return args
    }

    const handleCreateElement = (args: any[]) => {
        if (!shouldRun()) return args
        const info: ElementInfo = {
            type: args[0],
            props: args[1] ?? {},
            key: args[1]?.key,
            runtime: 'createElement',
        }
        if (!filter(info)) return args
        const next = patch(info)
        if (next && typeof next === 'object') {
            count++
            args[1] = next
        }
        return args
    }

    return subscribeHooks(options, handleJSX, handleCreateElement, undefined)
}

export function mapElements(
    filter: ElementFilter,
    mapper: (element: ReactElement, info: ElementInfo) => ReactElement | null,
    options: FindElementsOptions = {},
): () => void {
    let count = 0
    let applying = false

    const run = (element: ReactElement, info: ElementInfo) => {
        if (applying) return element
        if (options.max != null && count >= options.max) return element
        if (!filter(info)) return element

        count++
        applying = true
        try {
            return mapper(element, info)
        } finally {
            applying = false
        }
    }

    const handle = (element: ReactElement) => {
        const info: ElementInfo = {
            type: (element as any)?.type,
            props: (element as any)?.props ?? {},
            key: (element as any)?.key,
            runtime: 'jsx',
        }
        return run(element, info)
    }

    return subscribeHooks(options, undefined, undefined, handle)
}

export function replaceElements(
    filter: ElementFilter,
    replacement: ReactElement | null,
    options: FindElementsOptions = {},
): () => void {
    return mapElements(filter, () => replacement, options)
}

export function findModulesWithColor(
    color: ColorInput,
    callback: (exports: any, id: number) => void,
    options?: GetModulesOptions,
): () => void {
    return options
        ? getModules(withExportColor(color), callback, options)
        : getModules(withExportColor(color), callback)
}

function subscribeHooks(
    options: FindElementsOptions,
    beforeJSXHook?: (args: any[]) => any[],
    beforeCreateElementHook?: (args: any[]) => any[],
    afterHook?: (element: ReactElement) => any,
): () => void {
    const unsubs: Array<() => void> = []
    const watchJSX = options.jsx !== false
    const watchCreateElement = options.createElement !== false

    if (watchJSX) {
        if (beforeJSXHook) {
            unsubs.push(before(ReactJSXRuntime, 'jsx', beforeJSXHook as any))
            unsubs.push(before(ReactJSXRuntime, 'jsxs', beforeJSXHook as any))
        }
        if (afterHook) {
            unsubs.push(after(ReactJSXRuntime, 'jsx', afterHook as any))
            unsubs.push(after(ReactJSXRuntime, 'jsxs', afterHook as any))
        }
    }

    if (watchCreateElement) {
        if (beforeCreateElementHook)
            unsubs.push(
                before(React, 'createElement', beforeCreateElementHook as any),
            )
        if (afterHook)
            unsubs.push(after(React, 'createElement', afterHook as any))
    }

    return () => {
        for (const unsub of unsubs) unsub()
    }
}

function watchElements(
    filter: ElementFilter,
    callback: (info: ElementInfo) => void,
    options: FindElementsOptions,
): () => void {
    let count = 0
    const shouldRun = () => options.max == null || count < options.max

    const handleJSX = (args: any[]) => {
        if (!shouldRun()) return args
        const info: ElementInfo = {
            type: args[0],
            props: args[1] ?? {},
            key: args[2],
            runtime: 'jsx',
        }
        if (filter(info)) {
            count++
            callback(info)
        }
        return args
    }

    const handleCreateElement = (args: any[]) => {
        if (!shouldRun()) return args
        const info: ElementInfo = {
            type: args[0],
            props: args[1] ?? {},
            key: args[1]?.key,
            runtime: 'createElement',
        }
        if (filter(info)) {
            count++
            callback(info)
        }
        return args
    }

    return subscribeHooks(options, handleJSX, handleCreateElement, undefined)
}
