import { getAssetIdByName } from '@huecord/assets'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useSyncExternalStore } from 'react'
import { registry } from './instance'
import { toggled } from './visibility'
import type { JsonStorage } from '@huecord/json-storage'

const { TableRowGroup, TableSwitchRow } = Design

export interface Settings {
    hidden: string[]
}

export const useButtons = () =>
    useSyncExternalStore(registry.subscribe, registry.all)

export default function ButtonList({
    storage,
}: {
    storage: JsonStorage<Settings>
}) {
    const hidden = storage.use()?.hidden ?? []
    const buttons = useButtons()
    if (!buttons.length) return null

    return (
        <TableRowGroup title="Mostrar na barra lateral">
            {buttons.map(({ id, icon, label }) => (
                <TableSwitchRow
                    key={id}
                    icon={
                        <TableRowAssetIcon
                            name={getAssetIdByName(icon) ? icon : 'AppsIcon'}
                        />
                    }
                    label={label}
                    value={!hidden.includes(id)}
                    onValueChange={shown =>
                        storage.set(
                            { hidden: toggled(hidden, id, shown) },
                            true,
                        )
                    }
                />
            ))}
        </TableRowGroup>
    )
}
