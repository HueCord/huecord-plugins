import { getFailure, getRecord, setFailure } from './cache'
import { putPreviews } from './native'
import { createPreview } from './rows'
import type { Previews } from './native'

export const FailedText = 'Não foi possível carregar esta mensagem.'

const DeletedText = 'Esta mensagem foi excluída.'

const changed = new Set<string>()
let timeout: ReturnType<typeof setTimeout> | undefined

export function refresh(messageId: string) {
    changed.add(messageId)
    timeout ??= setTimeout(sendChanged)
}

function sendChanged() {
    timeout = undefined

    const previews: Previews = {}

    const ids = [...changed]
    changed.clear()

    for (const id of ids) {
        const record = getRecord(id)

        try {
            if (record) previews[id] = createPreview(record)
            else if (!getFailure(id)) {
                setFailure(id, DeletedText)
                previews[id] = { error: DeletedText }
            }
        } catch {
            previews[id] = { error: FailedText }
        }
    }

    if (Object.keys(previews).length) putPreviews(previews)
}

export function fail(messageId: string, reason: string, temporary = false) {
    setFailure(messageId, reason, temporary)
    putPreviews({ [messageId]: { error: reason } })
}

export function resetPreviews() {
    clearTimeout(timeout)
    timeout = undefined
    changed.clear()
}
