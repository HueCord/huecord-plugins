import { r as Metro } from "./types-CQfx9DeO.js";
import { t as ReactNative } from "./types-DF_Zi2C5.js";
import { a as PackagerAsset, i as CustomAsset, n as AssetId, o as RegisterableAsset, r as AssetOverride, t as Asset } from "./types-IvnfPU6E.js";
//#region lib/assets/src/preinit.d.ts
declare let AssetsRegistryModuleId: Metro.ModuleID | undefined;
declare let AssetsRegistry: ReactNative.AssetsRegistry;
//#endregion
//#region lib/assets/src/index.d.ts
declare function setPreferredAssetType(type: Asset['type']): void;
declare function getAssets(): Generator<Asset>;
declare function getCustomAssets(): Generator<CustomAsset>;
declare function getPackagerAssets(): Generator<PackagerAsset>;
declare function getAssetByName(name: string, type?: Asset['type']): Asset | undefined;
declare function getAssetsByName(name: string): Record<Asset['type'], Asset> | undefined;
declare function getAssetIdByName(name: string, type?: Asset['type']): AssetId | undefined;
declare function registerAsset(asset: RegisterableAsset): AssetId;
declare function addAssetOverride(asset: Asset | Asset['name'], override: AssetOverride): void;
declare function removeAssetOverride(asset: Asset | Asset['name']): boolean;
type AssetRegisteredCallback = (asset: Asset) => void;
declare function onAnyAssetRegistered(callback: AssetRegisteredCallback): () => void;
declare function onAssetRegistered(name: Asset['name'], callback: AssetRegisteredCallback): () => void;
//#endregion
export { getAssets as a, getPackagerAssets as c, registerAsset as d, removeAssetOverride as f, AssetsRegistryModuleId as h, getAssetIdByName as i, onAnyAssetRegistered as l, AssetsRegistry as m, addAssetOverride as n, getAssetsByName as o, setPreferredAssetType as p, getAssetByName as r, getCustomAssets as s, AssetRegisteredCallback as t, onAssetRegistered as u };