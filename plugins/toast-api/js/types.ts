import type { ComponentType, ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

export type ToastPosition = 'top' | 'bottom'
export type ToastIconSide = 'left' | 'right'
export type ToastVariant =
    | 'default'
    | 'success'
    | 'critical'
    | 'warning'
    | 'info'
export type ToastDurationMode = 'toast' | 'default' | 'override'

export type ToastTextVariant = string

export interface ToastIconEntity {
    type: string
    unicode?: string
    src?: string
    alt?: string
}

export interface ToastInput {
    key?: string
    content: ReactNode
    subtitle?: ReactNode
    icon?: number | (() => ReactNode)
    iconEntity?: ToastIconEntity
    IconComponent?: ComponentType<any>
    iconColor?: string
    recolorLegacyIcon?: boolean
    secondIcon?: number | (() => ReactNode)
    secondIconEntity?: ToastIconEntity
    SecondIconComponent?: ComponentType<any>
    secondIconColor?: string
    iconSide?: ToastIconSide
    variant?: ToastVariant
    containerStyle?: StyleProp<ViewStyle>
    duration?: number
    position?: ToastPosition
    onDismiss?: () => void
    onPress?: (id: string) => void
    closeOnPress?: boolean
}

export interface ToastEntry extends ToastInput {
    id: string
    key: string
    content: ReactNode
    variant: ToastVariant
    durationMs: number
    position: ToastPosition
    createdAt: number
}

export interface ToastApiSettings {
    position: ToastPosition
    maxVisible: number

    durationMode: ToastDurationMode
    defaultDurationMs: number
    overrideDurationMs: number
    minDurationMs: number
    maxDurationMs: number

    radius: number
    paddingY: number
    paddingX: number
    gap: number
    borderWidth: number
    shadow: boolean
    maxWidth: number
    iconSize: number
    iconSide: ToastIconSide
    showSecondIcon: boolean
    lineClamp: number

    textVariant: ToastTextVariant
    textSize: number
    textColor: string
    fontFamily: string
    backgroundColor: string
    borderColor: string

    showSubtitle: boolean
    subtitleVariant: ToastTextVariant

    overrideDiscordToasts: boolean
}
