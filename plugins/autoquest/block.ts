import { shortDate } from './catalog'
import type { Standing } from './catalog'

export interface AccountState {
    blockedUntil: number | null
    standing: Standing | null
    suspended: boolean
}

export interface AccountWarning {
    level: 'critical' | 'warning'
    title: string
    text: string
}

const isActive = (
    until: number | null | undefined,
    now: number,
): until is number => !!until && until > now

export function accountWarning(
    account: AccountState,
    now: number,
): AccountWarning | null {
    const suspendedUntil = account.standing?.questSuspendedUntil
    if (account.suspended || isActive(suspendedUntil, now))
        return {
            level: 'critical',
            title: 'Missões suspensas nesta conta',
            text: isActive(suspendedUntil, now)
                ? `O Discord suspendeu as missões desta conta até ${shortDate(suspendedUntil)}. O AutoQuest fica parado até lá.`
                : 'O Discord suspendeu as missões desta conta. O AutoQuest fica parado; veja os detalhes em Configurações → Central de segurança.',
        }

    if (account.standing?.blocked)
        return {
            level: 'critical',
            title:
                account.standing.state !== null && account.standing.state >= 500
                    ? 'Conta suspensa'
                    : 'Conta em risco',
            text: 'O Discord marcou esta conta na Central de segurança. Para não piorar a situação, o modo automático fica parado.',
        }

    if (isActive(account.blockedUntil, now))
        return {
            level: 'warning',
            title: 'Novas missões bloqueadas por enquanto',
            text: `O Discord não deixa esta conta entrar em missões novas até ${shortDate(account.blockedUntil)}. As missões já aceitas continuam.`,
        }

    return null
}

export function canAutoStart(
    account: AccountState,
    enrolled: boolean,
    now: number,
) {
    if (
        account.suspended ||
        account.standing?.blocked ||
        isActive(account.standing?.questSuspendedUntil, now)
    )
        return false
    return enrolled || !isActive(account.blockedUntil, now)
}
