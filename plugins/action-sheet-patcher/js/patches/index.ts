import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { after, before } from '@huecord/patcher'
import { findActionGroups } from './utils'
import type { PluginCleanupApi } from '@huecord/plugins/types'

type ActionSheetCallback<P extends {} = any> = (
    tree: React.ReactElement[],
    props: P,
) => void

type ActionSheetPatchOptions = {
    findActionGroups?: (
        element: React.ReactElement,
    ) => React.ReactElement[] | undefined
}

type ActionSheetPatchConfig<P extends {} = any> = {
    finder: string | RegExp
    callback: ActionSheetCallback<P>
    options?: ActionSheetPatchOptions
}

const actionSheetPatches: ActionSheetPatchConfig[] = []

function registerActionSheetPatch<P extends {} = any>(
    finder: string | RegExp,
    callback: ActionSheetCallback<P>,
    options?: ActionSheetPatchOptions,
) {
    actionSheetPatches.push({ finder, callback, options })

    return () => {
        const index = actionSheetPatches.findIndex(
            patch => patch.callback === callback,
        )
        if (index !== -1) actionSheetPatches.splice(index, 1)
    }
}

type PropsPatchCallback<P extends {} = any> = (props: P) => void

type PropsPatchConfig<P extends {} = any> = {
    finder: string | RegExp
    callback: PropsPatchCallback<P>
}

const actionSheetPropsPatches: PropsPatchConfig[] = []

export function registerPropsPatch<P extends {} = any>(
    finder: string | RegExp,
    callback: PropsPatchCallback<P>,
) {
    actionSheetPropsPatches.push({ finder, callback })

    return () => {
        const index = actionSheetPropsPatches.findIndex(
            patch => patch.callback === callback,
        )
        if (index !== -1) actionSheetPropsPatches.splice(index, 1)
    }
}

type ActionSheetResultWithTypeFunction = {
    type: React.FC
}

type ActionSheetResultWithChildren = {
    props: {
        children: React.ReactElement[]
    }
}

type MemoSheet = React.MemoExoticComponent<any>

type ActionSheetModule = {
    default: React.FC | MemoSheet
}

type ReportError = (error: unknown) => void

type ActionSheetActionCreators = {
    hideActionSheet: (...args: any[]) => unknown
    openLazy: (
        sheet: Promise<ActionSheetModule>,
        key: string,
        props: any,
        ...rest: any[]
    ) => unknown
}

const matches = (finder: string | RegExp, key: string) =>
    typeof finder === 'string' ? key === finder : finder.test(key)

export function patchActionSheet(
    cleanup: PluginCleanupApi,
    reportError: ReportError,
) {
    cleanup(
        getModules(
            withProps<ActionSheetActionCreators>('hideActionSheet', 'openLazy'),
            creators => {
                cleanup(
                    before(creators, 'openLazy', args => {
                        const [sheet, key, props] = args

                        for (const patch of actionSheetPropsPatches) {
                            if (!matches(patch.finder, key)) continue
                            try {
                                patch.callback(props)
                            } catch (error) {
                                reportError(error)
                            }
                        }

                        const sheetPatches = actionSheetPatches.filter(patch =>
                            matches(patch.finder, key),
                        )

                        if (
                            sheetPatches.length === 0 ||
                            typeof sheet?.then !== 'function'
                        )
                            return args

                        sheet
                            .then(module =>
                                patchSheetModule(
                                    module,
                                    props,
                                    cleanup,
                                    sheetPatches,
                                    reportError,
                                ),
                            )
                            .catch(reportError)

                        return args
                    }),
                )
            },
            { max: 1 },
        ),
    )
}

const patchedGroups = new WeakMap<object, Set<ActionSheetPatchConfig>>()

function applyPatches(
    patches: ActionSheetPatchConfig[],
    props: any,
    reportError: ReportError,
    findGroups: (
        patch: ActionSheetPatchConfig,
    ) => React.ReactElement[] | undefined,
) {
    for (const patch of patches) {
        try {
            const groups = findGroups(patch)
            if (!Array.isArray(groups)) continue

            const applied = patchedGroups.get(groups) ?? new Set()
            if (applied.has(patch)) continue
            patchedGroups.set(groups, applied.add(patch))

            patch.callback(groups, props)
        } catch (error) {
            reportError(error)
        }
    }
}

const groupsOf = (tree: unknown) => (patch: ActionSheetPatchConfig) =>
    patch.options?.findActionGroups?.(tree as React.ReactElement) ??
    findActionGroups(tree as React.ReactElement)

function patchMemoSheet(
    module: ActionSheetModule,
    props: any,
    cleanup: PluginCleanupApi,
    patches: ActionSheetPatchConfig[],
    reportError: ReportError,
) {
    const unpatch = after(module.default as MemoSheet, 'type', tree => {
        applyPatches(patches, props, reportError, groupsOf(tree))

        unpatch()

        return tree
    })
    cleanup(unpatch)
}

function patchLazySheet(
    module: ActionSheetModule,
    props: any,
    cleanup: PluginCleanupApi,
    patches: ActionSheetPatchConfig[],
    reportError: ReportError,
) {
    const unpatch = after(module, 'default', result => {
        if (typeof (result as any)?.type === 'function') {
            cleanup(
                after(
                    result as ActionSheetResultWithTypeFunction,
                    'type',
                    tree => {
                        applyPatches(
                            patches,
                            props,
                            reportError,
                            groupsOf(tree),
                        )

                        return tree
                    },
                ),
            )
        } else {
            applyPatches(
                patches,
                props,
                reportError,
                () =>
                    (result as ActionSheetResultWithChildren | null)?.props
                        ?.children,
            )
        }

        unpatch()

        return result
    })
    cleanup(unpatch)
}

export function patchSheetModule(
    module: ActionSheetModule,
    props: any,
    cleanup: PluginCleanupApi,
    patches: ActionSheetPatchConfig[],
    reportError: ReportError,
) {
    if (typeof module.default === 'object') {
        patchMemoSheet(module, props, cleanup, patches, reportError)
    } else {
        patchLazySheet(module, props, cleanup, patches, reportError)
    }
}

export default { registerActionSheetPatch, registerPropsPatch }
