import { useMemo } from 'react'
import { useStore } from 'zustand/react'
import { themesInternal } from '..'
import type {
    EntryKind,
    RegisteredGroup,
    ThemesStoreState,
} from '@huecord/themes-api/store'
import type { FontRole, ThemesState } from '@huecord/themes-api/types'

const {
    store: {
        themesStore,
        fontRoleOf,
        fontRoleSelectionOf,
        selectEmojiPack,
        selectFontPack,
        selectFontRole,
        selectIconPack,
        selectTheme,
    },
} = themesInternal

const GROUP_PREVIEW_SIZE = 3

export interface Kind {
    tab: string
    label: string
    all: string
    selection: Exclude<keyof ThemesState, 'format'>
    empty: string
    live?: boolean
    reset: () => Promise<void>
    select: (plugin: string, groupId: string, id: string) => Promise<void>
}

export const Kinds: Record<EntryKind, Kind> = {
    themes: {
        tab: 'Cores',
        label: 'cores',
        all: 'todas as',
        selection: 'colors',
        empty: 'Instale um plugin de tema para ter temas de cores.',
        live: true,
        reset: () => selectTheme(null),
        select: selectTheme,
    },
    fontPacks: {
        tab: 'Fontes',
        label: 'fontes',
        all: 'todas as',
        selection: 'fonts',
        empty: 'Instale um plugin de tema para ter pacotes de fontes. As fontes são aplicadas depois de recarregar.',
        reset: () => selectFontPack(null),
        select: selectFontPack,
    },
    iconPacks: {
        tab: 'Ícones',
        label: 'ícones',
        all: 'todos os',
        selection: 'icons',
        empty: 'Instale um plugin de tema para ter pacotes de ícones.',
        live: true,
        reset: () => selectIconPack(null),
        select: selectIconPack,
    },
    emojiPacks: {
        tab: 'Emojis',
        label: 'emojis',
        all: 'todos os',
        selection: 'emoji',
        empty: 'Instale um plugin de tema para ter pacotes de emojis. Os emojis são aplicados depois de recarregar.',
        reset: () => selectEmojiPack(null),
        select: selectEmojiPack,
    },
}

export const FontRoles: FontRole[] = ['sans', 'mono']

export const FontRoleLabels: Record<FontRole, string> = {
    sans: 'Sem serifa',
    mono: 'Monoespaçada',
}

export const FontRolePlurals: Record<FontRole, string> = {
    sans: 'sem serifa',
    mono: 'monoespaçadas',
}

export interface OptionEntry {
    key: string
    name: string
    description?: string
    plugin: string | null
    group: string
    id: string
    role?: FontRole
    family?: string
    selected: boolean
    select: () => Promise<void>
}

export interface Section {
    key: string
    heading?: string
    title?: string
    subtitle?: string
    plugin?: string
    group?: string
    role?: FontRole
    total?: number
    options: OptionEntry[]
}

interface OptionSource {
    plugin: string
    group: string
    id: string
}

type Picked = OptionSource | 'custom' | null

interface Selection {
    plugin: string
    group: string
    theme?: string
    pack?: string
}

function pickedOf(
    kind: EntryKind,
    selected: ThemesState,
    role?: FontRole,
): Picked {
    if (kind === 'fontPacks') {
        const picked = fontRoleSelectionOf(selected.fonts, role)
        if (!picked || picked === 'custom') return picked
        return { plugin: picked.plugin, group: picked.group, id: picked.pack }
    }

    const selection = selected[Kinds[kind].selection] as Selection | undefined
    if (!selection) return null
    return {
        plugin: selection.plugin,
        group: selection.group,
        id: (selection.theme ?? selection.pack)!,
    }
}

function isPicked(picked: Picked, plugin: string, groupId: string, id: string) {
    return (
        typeof picked === 'object' &&
        picked?.plugin === plugin &&
        picked.group === groupId &&
        picked.id === id
    )
}

function useSelected() {
    return useStore(themesStore, s => s.selected)
}

export interface ActiveOption {
    name: string
    icon?: string
    groupName?: string
    detail?: string
    source?: OptionSource
}

export function useActiveOption(kind: EntryKind): ActiveOption {
    const selected = useSelected()
    const providers = useStore(themesStore, s => s.providers)
    const groups = useStore(themesStore, s => s.groups)

    return useMemo(() => {
        let picked = pickedOf(kind, selected)
        const nameOf = (picked: Picked) => pickedNameOf(kind, picked, groups)

        let detail: string | undefined
        if (kind === 'fontPacks' && picked === 'custom') {
            detail = `${FontRoleLabels.mono}: ${nameOf(pickedOf(kind, selected, 'mono'))}`
            picked = pickedOf(kind, selected, 'sans')
        }

        if (picked === 'custom')
            return { name: nameOf(picked), icon: 'TextIcon', detail }

        const group = picked && groups[picked.plugin]?.[picked.group]
        if (!picked || !group?.[kind][picked.id])
            return { name: 'Discord', icon: 'ClydeIcon', detail }

        return {
            name: nameOf(picked),
            icon: providers[picked.plugin]?.icon,
            groupName: group.name ?? picked.group,
            detail,
            source: picked,
        }
    }, [kind, selected, providers, groups])
}

function pickedNameOf(
    kind: EntryKind,
    picked: Picked,
    groups: ThemesStoreState['groups'],
) {
    if (picked === 'custom') return 'Personalizadas'
    if (!picked) return 'Discord'
    return (
        groups[picked.plugin]?.[picked.group]?.[kind][picked.id]?.name ??
        picked.id
    )
}

export function useFontRolePickNames() {
    const selected = useSelected()
    const groups = useStore(themesStore, s => s.groups)

    return useMemo(
        () =>
            Object.fromEntries(
                FontRoles.map(role => [
                    role,
                    pickedNameOf(
                        'fontPacks',
                        pickedOf('fontPacks', selected, role),
                        groups,
                    ),
                ]),
            ) as Record<FontRole, string>,
        [selected, groups],
    )
}

export function useAnySelected() {
    return useStore(themesStore, s =>
        Object.values(Kinds).some(({ selection }) => s.selected[selection]),
    )
}

export async function resetAll() {
    const { selected } = themesStore.getState()
    const kinds = Object.values(Kinds)
    const needsReload = kinds.some(
        ({ live, selection }) => !live && selected[selection],
    )
    await Promise.all(kinds.map(({ reset }) => reset()))
    return needsReload
}

export function useKindSections(kind: EntryKind, role?: FontRole) {
    const selected = useSelected()
    const providers = useStore(themesStore, s => s.providers)
    const groups = useStore(themesStore, s => s.groups)

    return useMemo(() => {
        const picked = pickedOf(kind, selected, role)
        const list: Section[] = [
            {
                key: 'discord',
                subtitle:
                    picked === 'custom'
                        ? 'Escolhidas fonte por fonte. Escolha uma aqui para usá-la em todas.'
                        : undefined,
                role,
                options: [discordOptionOf(kind, picked, role)],
            },
        ]

        for (const [plugin, pluginGroups] of Object.entries(groups)) {
            const provider = providers[plugin]

            for (const [groupId, group] of Object.entries(pluginGroups)) {
                const options = optionsOf(
                    kind,
                    plugin,
                    groupId,
                    group,
                    picked,
                    role,
                )
                if (!options.length) continue

                const preview = previewOf(options)
                list.push({
                    key: JSON.stringify([plugin, groupId]),
                    title: group.name ?? groupId,
                    subtitle: group.description ?? provider?.name ?? plugin,
                    plugin,
                    group: groupId,
                    role,
                    total:
                        preview.length < options.length
                            ? options.length
                            : undefined,
                    options: preview,
                })
            }
        }

        return list
    }, [groups, providers, kind, selected, role])
}

export function useGroupEntries(
    kind: EntryKind,
    plugin: string,
    groupId: string,
    role?: FontRole,
) {
    const selected = useSelected()
    const group = useStore(themesStore, s => s.groups[plugin]?.[groupId])

    return useMemo(
        () =>
            group
                ? optionsOf(
                      kind,
                      plugin,
                      groupId,
                      group,
                      pickedOf(kind, selected, role),
                      role,
                  )
                : [],
        [group, kind, plugin, groupId, selected, role],
    )
}

function discordOptionOf(
    kind: EntryKind,
    picked: Picked,
    role?: FontRole,
): OptionEntry {
    const { label } = Kinds[kind]

    return {
        key: 'discord',
        name: 'Discord',
        description: `${label[0]!.toUpperCase()}${label.slice(1)}${role ? ` ${FontRolePlurals[role]}` : ''} padrão do Discord.`,
        plugin: null,
        group: '',
        id: 'discord',
        role,
        selected: picked === null,
        select: role ? () => selectFontRole(role, null) : Kinds[kind].reset,
    }
}

function optionsOf(
    kind: EntryKind,
    plugin: string,
    groupId: string,
    group: RegisteredGroup,
    picked: Picked,
    role?: FontRole,
): OptionEntry[] {
    const { select } = Kinds[kind]
    let entries = Object.entries(group[kind])

    if (role)
        entries = entries.filter(([, pack]) =>
            Object.keys(
                (pack as RegisteredGroup['fontPacks'][string]).families,
            ).some(family => fontRoleOf(family) === role),
        )

    return entries.map(([id, option]) => ({
        key: JSON.stringify([plugin, groupId, id]),
        name: option.name,
        description: option.description,
        plugin,
        group: groupId,
        id,
        role,
        selected: isPicked(picked, plugin, groupId, id),
        select: role
            ? () => selectFontRole(role, plugin, groupId, id)
            : () => select(plugin, groupId, id),
    }))
}

function previewOf(options: OptionEntry[]) {
    const index = options.findIndex(option => option.selected)
    if (index < GROUP_PREVIEW_SIZE) return options.slice(0, GROUP_PREVIEW_SIZE)
    return [options[index]!, ...options.slice(0, GROUP_PREVIEW_SIZE - 1)]
}
