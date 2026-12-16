import { r as Metro } from "./types-CQfx9DeO.js";
import { a as GetModulesUnsubscribeFunction, m as LookupNotFoundResult, n as GetModulesCallback, s as WaitForModulesCallback, u as WaitForModulesUnsubscribeFunction } from "./index-DmuoqyL0.js";
declare namespace finders_d_exports {
  export { getModuleWithImportedPath, lookupModuleWithImportedPath, waitForModuleWithImportedPath };
}
declare function lookupModuleWithImportedPath<T = any>(path: string): [exports: T, id: Metro.ModuleID] | LookupNotFoundResult;
declare function waitForModuleWithImportedPath<T = any>(path: string, callback: WaitForModulesCallback<T>): WaitForModulesUnsubscribeFunction;
declare function getModuleWithImportedPath<T>(path: string, callback: GetModulesCallback<T>): GetModulesUnsubscribeFunction;
//#endregion
export { waitForModuleWithImportedPath as i, getModuleWithImportedPath as n, lookupModuleWithImportedPath as r, finders_d_exports as t };