import { bt as noop, y as DiscordModules } from "./types-CQfx9DeO.js";
declare namespace index_d_exports {
  export { SettingsItem, SettingsModulesLoadedSubscription, SettingsSection, addSettingsItemToSection, isSettingsModulesLoaded, onSettingsModulesLoaded, refreshSettings, registerSettingsItem, registerSettingsItems, registerSettingsSection };
}
type SettingsItem = DiscordModules.Modules.Settings.SettingsItem;
type SettingsSection = DiscordModules.Modules.Settings.SettingsSection;
type SettingsModulesLoadedSubscription = () => void;
declare function isSettingsModulesLoaded(): boolean;
declare function onSettingsModulesLoaded(subcription: SettingsModulesLoadedSubscription): typeof noop;
declare function registerSettingsSection(key: string, section: SettingsSection): () => void;
declare function registerSettingsItem(key: string, item: SettingsItem): () => void;
declare function registerSettingsItems(record: Record<string, SettingsItem>): () => void;
declare function addSettingsItemToSection(key: string, item: string, index?: number): () => void;
declare function addSettingsItemToSection(key: string, fn: (items: string[]) => string[]): () => void;
declare function refreshSettings(): void;
//#endregion
export { index_d_exports as a, refreshSettings as c, registerSettingsSection as d, addSettingsItemToSection as i, registerSettingsItem as l, SettingsModulesLoadedSubscription as n, isSettingsModulesLoaded as o, SettingsSection as r, onSettingsModulesLoaded as s, SettingsItem as t, registerSettingsItems as u };