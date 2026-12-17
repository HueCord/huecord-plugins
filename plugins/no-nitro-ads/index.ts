import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { after } from '@huecord/patcher'
import { cloneElement } from 'react'
import { componentSlot, withoutSettings } from './hiding'
import SettingsComponent from './settings'
import {
    ComponentPaths,
    DefaultSettings,
    HiddenSettingKeys,
    SettingsOverviewPath,
} from './targets'
import type { ReactElement } from 'react'
import type { Section } from './hiding'
import type { ComponentGroup, Settings } from './targets'

type AnyFunction = (...args: unknown[]) => unknown
type Overview = { sections: Section[] }

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1, -4)

function findOverview(props: Record<string, unknown>) {
    for (const prop in props) {
        const value = props[prop] as Partial<Overview> | null | undefined
        if (Array.isArray(value?.sections))
            return [prop, value as Overview] as const
    }
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage }) {
        const isOn = (group: keyof Settings) =>
            ({ ...DefaultSettings, ...jsonStorage.cache })[group]

        const hide = (group: ComponentGroup, path: string) =>
            getModuleWithImportedPath<Record<string, unknown>>(path, module => {
                const slot = componentSlot(module, nameOf(path))
                if (!slot) return

                const [host, key] = slot
                cleanup(
                    after(host as Record<string, AnyFunction>, key, rendered =>
                        isOn(group) ? null : rendered,
                    ),
                )
            })

        const filtered = new WeakMap<Overview, Overview>()

        const filterOverview = (el: unknown) => {
            if (!isOn('settings')) return el

            const element = el as ReactElement<Record<string, unknown>> | null
            const entry = element?.props && findOverview(element.props)
            if (!entry) return el

            const [prop, overview] = entry
            let next = filtered.get(overview)
            if (!next) {
                next = {
                    ...overview,
                    sections: withoutSettings(
                        overview.sections,
                        HiddenSettingKeys,
                    ),
                }
                filtered.set(overview, next)
            }

            return cloneElement(element!, { [prop]: next })
        }

        cleanup(
            ...(Object.keys(ComponentPaths) as ComponentGroup[]).flatMap(
                group => ComponentPaths[group].map(path => hide(group, path)),
            ),
            getModuleWithImportedPath<Record<string, AnyFunction>>(
                SettingsOverviewPath,
                module => cleanup(after(module, 'default', filterOverview)),
            ),
        )
    },
    SettingsComponent,
})
