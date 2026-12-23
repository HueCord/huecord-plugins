import {
    getModuleWithImportedPath,
    lookupModuleWithImportedPath,
} from '@huecord/discord/utils/modules/finders'
import { afterJSX } from '@huecord/react/jsx-runtime'
import { Children, isValidElement } from 'react'
import CaptchaHost from './ui/CaptchaHost'
import type { ComponentType, ReactElement, ReactNode } from 'react'

type Cleanup = (...undos: (() => unknown)[]) => void

interface OverlayProps {
    overlay?: boolean
    offset?: { top?: number }
    children?: ReactNode
}

interface ToastContainerModule {
    ToastContainer?: ComponentType<OverlayProps>
}

interface SafeAreaEntry {
    safeAreaInsets?: { top?: number }
}

interface SafeAreaStore {
    getState?(): { byAppEntry?: Record<string, SafeAreaEntry> }
    setState?(state: { byAppEntry: Record<string, SafeAreaEntry> }): void
}

const ToastsPath = 'design/mana/components/Toast/ToastContainer.native.tsx'
const SafeAreaPath = 'modules/safe_area/SafeAreaStore.native.tsx'
const InsetNudge = 0.0001

function redraw() {
    const [module] = lookupModuleWithImportedPath<{ default?: SafeAreaStore }>(
        SafeAreaPath,
    )
    const store = module?.default
    const entries = store?.getState?.()?.byAppEntry
    if (!entries || !store?.setState) return
    const nudged = Object.entries(entries).map(([key, entry]) => {
        const insets = entry?.safeAreaInsets
        return typeof insets?.top === 'number'
            ? [
                  key,
                  {
                      ...entry,
                      safeAreaInsets: {
                          ...insets,
                          top: insets.top + InsetNudge,
                      },
                  },
              ]
            : [key, entry]
    })
    store.setState({ byAppEntry: Object.fromEntries(nudged) })
}

function CaptchaLayer({ offset, children }: OverlayProps) {
    return (
        <>
            {children}
            <CaptchaHost top={offset?.top} />
        </>
    )
}

function overlayProps(element: ReactElement<OverlayProps>) {
    if (element.props?.overlay === true) return element.props
    const inner = Children.toArray(element.props?.children).find(
        child =>
            isValidElement<OverlayProps>(child) && child.props.overlay === true,
    ) as ReactElement<OverlayProps> | undefined
    return inner?.props
}

export function patchOverlay(
    cleanup: Cleanup,
    report: (error: unknown) => void,
) {
    cleanup(
        getModuleWithImportedPath<ToastContainerModule>(
            ToastsPath,
            ({ ToastContainer }) => {
                if (!ToastContainer)
                    return report('A camada de avisos do Discord mudou')
                const timer = setTimeout(() => {
                    try {
                        redraw()
                    } catch (error) {
                        report(error)
                    }
                }, 0)
                cleanup(
                    () => clearTimeout(timer),
                    afterJSX(ToastContainer, element => {
                        const props = element && overlayProps(element)
                        if (!props) return element
                        return (
                            <CaptchaLayer overlay offset={props.offset}>
                                {element}
                            </CaptchaLayer>
                        )
                    }),
                )
            },
        ),
    )
}
