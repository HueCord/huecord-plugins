import { Design } from '@huecord/discord/design'
import { useEffect, useState } from 'react'
import { pluginSettings, themesInternal } from '..'
import {
    downloadAndSelect,
    downloadSupported,
    formatSize,
    matchOf,
} from '../utils/downloadable'
import { Kinds } from '../utils/kinds'
import { markReloadNeeded } from '../utils/reload'
import { showErrorToast } from '../utils/toasts'
import type { EntryKind } from '@huecord/themes-api/store'
import type { AvailablePlugin } from '@huecord/types/plugins/settings.plugins'

const { Button, Stack, TableRow, TableRowGroup, Text } = Design

function packsOf(kind: EntryKind, plugin: string) {
    const groups =
        themesInternal.store.themesStore.getState().groups[plugin] ?? {}
    return Object.entries(groups).flatMap(([group, entries]) =>
        Object.keys(entries[kind]).map(id => ({ group, id })),
    )
}

export function Downloadable({ kind }: { kind: EntryKind }) {
    const api = pluginSettings
    const match = matchOf(kind)
    const [available, setAvailable] = useState<AvailablePlugin[]>([])
    const [busy, setBusy] = useState<string | null>(null)

    useEffect(() => {
        if (!match || !downloadSupported(api)) return
        let alive = true
        api.listAvailable(match)
            .then(list => {
                if (alive) setAvailable(list)
            })
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [kind])

    if (!match || !downloadSupported(api) || !available.length) return null

    const download = async (plugin: AvailablePlugin) => {
        setBusy(plugin.id)
        const result = await downloadAndSelect(plugin.id, {
            installAndStart: id => api.installAndStart(id),
            packsOf: id => packsOf(kind, id),
            select: async (id, group, pack) => {
                await Kinds[kind].select(id, group, pack)
                if (!Kinds[kind].live) markReloadNeeded()
            },
        })
        setBusy(null)

        if (result.ok)
            setAvailable(list => list.filter(item => item.id !== plugin.id))
        else showErrorToast(result.message)
    }

    return (
        <Stack spacing={12}>
            <Text variant="eyebrow" color="text-muted">
                Para baixar
            </Text>
            <TableRowGroup>
                {available.map(plugin => (
                    <TableRow
                        key={plugin.id}
                        label={plugin.name}
                        subLabel={[plugin.description, formatSize(plugin.size)]
                            .filter(Boolean)
                            .join(' · ')}
                        trailing={
                            <Button
                                size="sm"
                                variant="primary"
                                text={
                                    busy === plugin.id
                                        ? 'Baixando...'
                                        : 'Baixar'
                                }
                                disabled={busy !== null}
                                onPress={() => download(plugin)}
                            />
                        }
                    />
                ))}
            </TableRowGroup>
        </Stack>
    )
}
