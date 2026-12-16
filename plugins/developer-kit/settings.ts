import {
    addSettingsItemToSection,
    registerSettingsItems,
} from '@huecord/discord/modules/settings'
import { api } from '.'
import { Setting } from './constants'
import AssetBrowserSetting from './definitions/AssetBrowserSetting'
import DTAutoConnectSetting from './definitions/DTAutoConnectSetting'
import DTConnectSetting from './definitions/DTConnectSetting'
import DTDisconnectSetting from './definitions/DTDisconnectSetting'
import EvalJSSetting from './definitions/EvalJSSetting'
import RDTAutoConnectSetting from './definitions/RDTAutoConnectSetting'
import RDTConnectSetting from './definitions/RDTConnectSetting'
import RDTDisconnectSetting from './definitions/RDTDisconnectSetting'
import TestErrorBoundarySetting from './definitions/TestErrorBoundarySetting'
import HueCordDeveloperSetting from './definitions/HueCordDeveloperSetting'

export function register() {
    api.cleanup(
        registerSettingsItems({
            [Setting.HueCordDeveloper]: HueCordDeveloperSetting,
            [Setting.DTAutoConnect]: DTAutoConnectSetting,
            [Setting.DTConnect]: DTConnectSetting,
            [Setting.DTDisconnect]: DTDisconnectSetting,
            [Setting.RDTAutoConnect]: RDTAutoConnectSetting,
            [Setting.RDTConnect]: RDTConnectSetting,
            [Setting.RDTDisconnect]: RDTDisconnectSetting,
            [Setting.EvalJS]: EvalJSSetting,
            [Setting.AssetBrowser]: AssetBrowserSetting,
            [Setting.TestErrorBoundary]: TestErrorBoundarySetting,
        }),
        addSettingsItemToSection('HUECORD', Setting.HueCordDeveloper, -1),
    )
}
