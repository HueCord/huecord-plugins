import { bt as noop } from "./types-CQfx9DeO.js";
import { n as SettingsModulesLoadedSubscription, r as SettingsSection, t as SettingsItem } from "./index-BpL5LgXa.js";
declare namespace _internal_d_exports {
  export { sConfig, sRefresher, sSections, sSubscriptions };
}
declare const sSections: Record<string, SettingsSection>;
declare const sConfig: Record<string, SettingsItem>;
declare const sSubscriptions: Set<SettingsModulesLoadedSubscription>;
declare const sRefresher: {
  navigator: number;
  overviewScreen: number;
  callNavigator: typeof noop;
  callOverviewScreen: typeof noop;
  callSearchableSettingsList: typeof noop;
};
//#endregion
export { sSubscriptions as a, sSections as i, sConfig as n, sRefresher as r, _internal_d_exports as t };