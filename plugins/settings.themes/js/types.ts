import type { EntryKind } from '@huecord/themes-api/store'
import type { FontRole } from '@huecord/themes-api/types'

export interface KindRouteParams {
    kind: EntryKind
    role?: FontRole
}

export interface GroupRouteParams {
    kind: EntryKind
    plugin: string
    group: string
    role?: FontRole
}

export interface FontFamilyRouteParams {
    family: string
}
