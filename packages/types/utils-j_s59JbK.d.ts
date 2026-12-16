import { r as Metro } from "./types-CQfx9DeO.js";
declare namespace index_d_exports {
  export { ModuleFirstRequiredCallback, ModuleInitializedCallback, onAnyModuleFirstRequired, onAnyModuleInitialized, onModuleFirstRequired, onModuleInitialized };
}
type ModuleFirstRequiredCallback = (id: Metro.ModuleID) => void;
type ModuleInitializedCallback = (id: Metro.ModuleID, exports: Metro.ModuleExports) => void;
declare function onAnyModuleInitialized(callback: ModuleInitializedCallback): () => void;
declare function onModuleInitialized(id: Metro.ModuleID, callback: ModuleInitializedCallback): () => void;
declare function onAnyModuleFirstRequired(callback: ModuleFirstRequiredCallback): () => void;
declare function onModuleFirstRequired(id: Metro.ModuleID, callback: ModuleFirstRequiredCallback): () => void;
declare namespace utils_d_exports {
  export { getInitializedModuleExports, getModuleDependencies, isModuleExportBad, isModuleInitialized };
}
declare function getModuleDependencies(id: Metro.ModuleID): Metro.DependencyMap | undefined;
declare function isModuleInitialized(id: Metro.ModuleID): number | undefined;
declare function getInitializedModuleExports(id: Metro.ModuleID): Metro.ModuleExports | undefined;
declare function isModuleExportBad(exp: Metro.ModuleExports[PropertyKey]): boolean;
//#endregion
export { utils_d_exports as a, index_d_exports as c, onModuleFirstRequired as d, onModuleInitialized as f, isModuleInitialized as i, onAnyModuleFirstRequired as l, getModuleDependencies as n, ModuleFirstRequiredCallback as o, isModuleExportBad as r, ModuleInitializedCallback as s, getInitializedModuleExports as t, onAnyModuleInitialized as u };