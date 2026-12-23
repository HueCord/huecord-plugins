import type { Captcha } from './captcha'
import type { Controller } from './controller'

export const instance: { controller?: Controller; captcha?: Captcha } = {}
