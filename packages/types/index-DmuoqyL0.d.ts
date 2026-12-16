import { c as If, f as Not, it as Filter, lt as FilterResult, n as MaybeDefaultExportMatched, r as Metro } from "./types-CQfx9DeO.js";
declare namespace _internal_d_exports {
  export { FilterResultFlag, FilterResultFlagToHumanReadable, FilterResultFlags, RunFilterOptions, RunFilterReturnExportsOptions, exportsFromFilterResultFlag, noDefaultExportsCache, runFilter };
}
interface RunFilterOptions {
  skipDefault?: boolean;
  initialize?: boolean;
}
type RunFilterReturnExportsOptions<ReturnNamespace extends boolean = boolean> = RunFilterOptions & If<ReturnNamespace, {
  returnNamespace: true;
}, {
  returnNamespace?: false;
}>;
declare const FilterResultFlags: {
  Found: number;
  Default: number;
  Namespace: number;
};
type FilterResultFlag = (typeof FilterResultFlags)[keyof typeof FilterResultFlags];
declare const FilterResultFlagToHumanReadable: Record<FilterResultFlag, string>;
declare const noDefaultExportsCache: Set<number>;
declare function runFilter(filter: Filter, id: Metro.ModuleID, exports?: Metro.ModuleExports, options?: RunFilterOptions): FilterResultFlag | undefined;
declare function exportsFromFilterResultFlag(flag: FilterResultFlag, exports: Metro.ModuleExports, options?: RunFilterReturnExportsOptions): any;
//#endregion
//#region lib/modules/src/finders/lookup.d.ts
type LookupModulesOptions<ReturnNamespace extends boolean = boolean, Initialize extends boolean = boolean> = RunFilterReturnExportsOptions<ReturnNamespace> & {
  cached?: boolean;
} & If<Not<Initialize>, {
  initialize: false;
}, {
  initialize?: true;
}>;
type LookupModulesResult<F extends Filter, O extends LookupModulesOptions> = [exports: LookupFilterResult<F, O>, id: Metro.ModuleID];
type LookupFilterResult<F extends Filter, O extends LookupModulesOptions> = O extends LookupModulesOptions<any, false> ? InitializedLookupFilterResult<F, O> | undefined : InitializedLookupFilterResult<F, O>;
type InitializedLookupFilterResult<F extends Filter, O extends LookupModulesOptions> = O extends RunFilterReturnExportsOptions<true> ? MaybeDefaultExportMatched<FilterResult<F>> : FilterResult<F>;
declare const NotFoundResult: readonly [];
type LookupNotFoundResult = typeof NotFoundResult;
declare function lookupModules<F extends Filter>(filter: F): Generator<LookupModulesResult<F, object>, undefined>;
declare function lookupModules<F extends Filter, const O extends LookupModulesOptions>(filter: F, options: O): Generator<LookupModulesResult<F, O>, undefined>;
declare function lookupModule<F extends Filter>(filter: F): LookupModulesResult<F, object> | LookupNotFoundResult;
declare function lookupModule<F extends Filter, const O extends LookupModulesOptions>(filter: F, options: O): LookupModulesResult<F, O> | LookupNotFoundResult;
//#endregion
//#region lib/modules/src/finders/wait.d.ts
type WaitForModulesUnsubscribeFunction = () => void;
type WaitForModulesCallback<T> = (exports: T, id: Metro.ModuleID) => any;
type WaitForModulesOptions<ReturnNamespace extends boolean = boolean> = RunFilterReturnExportsOptions<ReturnNamespace> & {
  cached?: boolean;
};
type WaitForModulesResult<F extends Filter, O extends WaitForModulesOptions> = O extends RunFilterReturnExportsOptions<true> ? MaybeDefaultExportMatched<FilterResult<F>> : FilterResult<F>;
declare function waitForModules<F extends Filter>(filter: F, callback: WaitForModulesCallback<WaitForModulesResult<F, object>>): WaitForModulesUnsubscribeFunction;
declare function waitForModules<F extends Filter, O extends WaitForModulesOptions>(filter: F, callback: WaitForModulesCallback<WaitForModulesResult<F, O>>, options: O): WaitForModulesUnsubscribeFunction;
//#endregion
//#region lib/modules/src/finders/get.d.ts
type GetModulesOptions<ReturnNamespace extends boolean = boolean> = WaitForModulesOptions<ReturnNamespace> & LookupModulesOptions<ReturnNamespace, true> & {
  max?: number;
};
type GetModulesResult<F extends Filter, O extends GetModulesOptions> = WaitForModulesResult<F, O>;
type GetModulesCallback<T> = (exports: T, id: Metro.ModuleID) => any;
type GetModulesUnsubscribeFunction = () => void;
declare function getModules<F extends Filter>(filter: F, callback: GetModulesCallback<FilterResult<F>>): GetModulesUnsubscribeFunction;
declare function getModules<F extends Filter, const O extends GetModulesOptions>(filter: F, callback: GetModulesCallback<GetModulesResult<F, O>>, options: O): GetModulesUnsubscribeFunction;
declare namespace index_d_exports {
  export { GetModulesCallback, GetModulesOptions, GetModulesResult, GetModulesUnsubscribeFunction, LookupModulesOptions, LookupModulesResult, LookupNotFoundResult, NotFoundResult, WaitForModulesCallback, WaitForModulesOptions, WaitForModulesResult, WaitForModulesUnsubscribeFunction, getModules, lookupModule, lookupModules, waitForModules };
}
//#endregion
export { lookupModules as _, GetModulesUnsubscribeFunction as a, WaitForModulesOptions as c, waitForModules as d, LookupModulesOptions as f, lookupModule as g, NotFoundResult as h, GetModulesResult as i, WaitForModulesResult as l, LookupNotFoundResult as m, GetModulesCallback as n, getModules as o, LookupModulesResult as p, GetModulesOptions as r, WaitForModulesCallback as s, index_d_exports as t, WaitForModulesUnsubscribeFunction as u, FilterResultFlag as v, _internal_d_exports as y };