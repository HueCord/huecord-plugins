import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'

export let commands: any
export let messageUtil: any

getModules(withProps('sendBotMessage'), exports => {
	messageUtil = exports
})

getModules(withProps('getBuiltInCommands'), exports => {
	commands = exports
})
