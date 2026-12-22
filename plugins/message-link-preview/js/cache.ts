import { MessageStore } from './discord'
import { createFailures } from './failures'
import type { MessageRecord } from './types'

const MaxRecords = 200

const linked = new Map<string, string>()
const records = new Map<string, MessageRecord>()
const failures = createFailures()

export function addLinked(messageId: string, channelId: string) {
    linked.set(messageId, channelId)
}

export function isLinked(messageId: string | undefined) {
    return !!messageId && linked.has(messageId)
}

export function getRecord(messageId: string) {
    const channelId = linked.get(messageId)

    return (
        (channelId && MessageStore().getMessage(channelId, messageId)) ||
        records.get(messageId)
    )
}

export function getFetchedRecord(messageId: string) {
    return records.get(messageId)
}

export function storeRecord(record: MessageRecord) {
    records.delete(record.id)
    records.set(record.id, record)

    if (records.size > MaxRecords) records.delete(records.keys().next().value!)
}

export function deleteRecord(messageId: string) {
    records.delete(messageId)
}

export function getFailure(messageId: string) {
    return failures.get(messageId)
}

export function setFailure(
    messageId: string,
    reason: string,
    temporary = false,
) {
    failures.set(messageId, reason, temporary)
}

export function resetCache() {
    linked.clear()
    records.clear()
    failures.clear()
}
