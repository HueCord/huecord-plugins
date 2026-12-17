import { getAssetIdByName } from '@huecord/assets'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { Clipboard } from '@huecord/externals/react-native-clipboard'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Image } from 'react-native'
import { PremiumPrice } from '../premium'
import type { createPremiumClient, Payment } from '../premium'

const { Button, Card, Stack, Text } = Design

const PollEveryMs = 4_000

const StatusText: Record<Payment['status'], string> = {
    pending: 'Aguardando o pagamento…',
    paid: 'Pagamento confirmado! Premium ativado.',
    review: 'Pagamento recebido. Ele está em revisão; fale com o suporte no servidor.',
    expired: 'Este Pix expirou. Gere outro.',
    failed: 'O pagamento falhou. Gere outro Pix.',
}

const qrSource = (base64: string) => ({
    uri: base64.startsWith('data:')
        ? base64
        : `data:image/png;base64,${base64}`,
})

interface Props {
    client: ReturnType<typeof createPremiumClient>
    userId: string
    username: string
    onPaid(): void
}

export default function PaymentSheet({
    client,
    userId,
    username,
    onPaid,
}: Props) {
    const [payment, setPayment] = useState<Payment | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)

    const create = async () => {
        setBusy(true)
        setError(null)
        try {
            setPayment(await client.checkout(userId, username))
        } catch (e: any) {
            setError(e?.message ?? String(e))
        } finally {
            setBusy(false)
        }
    }

    useEffect(() => {
        if (payment?.status !== 'pending') return
        const timer = setInterval(async () => {
            try {
                const next = await client.payment(payment.id)
                setPayment(current =>
                    current?.id === next.id ? { ...current, ...next } : current,
                )
                if (next.status === 'paid' || next.premium) onPaid()
            } catch {}
        }, PollEveryMs)
        return () => clearInterval(timer)
    }, [payment?.id, payment?.status])

    if (!payment)
        return (
            <Card>
                <Stack spacing={12}>
                    <Text variant="heading-md/semibold">HueCord Premium</Text>
                    <Text variant="text-md/medium">
                        Libera o modo automático do AutoQuest para sempre, com
                        um pagamento único de {PremiumPrice} via Pix.
                    </Text>
                    {error && (
                        <Text
                            variant="text-sm/medium"
                            color="text-feedback-critical"
                        >
                            {error}
                        </Text>
                    )}
                    <Button
                        text={`Comprar por ${PremiumPrice}`}
                        variant="primary"
                        icon={getAssetIdByName('NitroWheelIcon')}
                        loading={busy}
                        disabled={busy}
                        onPress={create}
                    />
                </Stack>
            </Card>
        )

    return (
        <Card>
            <Stack spacing={12} style={{ alignItems: 'center' }}>
                <Text variant="heading-md/semibold">Pague com Pix</Text>
                {payment.status === 'pending' && payment.qrCodeBase64 && (
                    <Image
                        source={qrSource(payment.qrCodeBase64)}
                        style={{ width: 220, height: 220, borderRadius: 8 }}
                    />
                )}
                <Stack
                    direction="horizontal"
                    spacing={8}
                    style={{ alignItems: 'center' }}
                >
                    {payment.status === 'pending' && <ActivityIndicator />}
                    <Text variant="text-md/medium">
                        {StatusText[payment.status]}
                    </Text>
                </Stack>
                {payment.status === 'pending' && payment.copyPaste && (
                    <Button
                        text="Copiar código Pix"
                        variant="primary"
                        icon={getAssetIdByName('CopyIcon')}
                        onPress={() => {
                            Clipboard.setString(payment.copyPaste!)
                            ToastActionCreators.open('AUTOQUEST_PIX_COPIED', {
                                text: 'Código Pix copiado',
                                variant: 'success',
                            })
                        }}
                    />
                )}
                {(payment.status === 'expired' ||
                    payment.status === 'failed') && (
                    <Button
                        text="Gerar outro Pix"
                        variant="secondary"
                        loading={busy}
                        onPress={create}
                    />
                )}
                <Text variant="text-xs/medium" color="text-muted">
                    Valor: {PremiumPrice} · Premium vitalício na sua conta do
                    Discord
                </Text>
            </Stack>
        </Card>
    )
}
