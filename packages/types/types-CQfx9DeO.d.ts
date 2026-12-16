import { t as error_d_exports } from "./error-DaAofQGb.js";
import { b as UnpatchFunction, l as InsteadHook, n as AfterHook, r as BeforeHook, s as HookOptions, y as UnknownFunction } from "./types-Chhaj_JP.js";
import { n as promise_d_exports } from "./promise-8SAFxUcZ.js";
import { s as proxy_d_exports } from "./proxy-De3H8t1w.js";
import { n as ReactNavigationParamList } from "./react-navigation-C0E6Cr3d.js";
import { ComponentProps, ComponentType, FC, ForwardRefExoticComponent, MemoExoticComponent, ReactElement, ReactNode, RefAttributes, RefObject } from "react";
import { StackScreenProps } from "@react-navigation/stack";
import { ColorValue, ImageProps, ImageSourcePropType, ImageStyle, LayoutRectangle, NativeScrollEvent, PressableProps, ScrollView, ScrollViewProps, StyleProp, TextInputProps as TextInputProps$1, TextProps as TextProps$1, TextStyle, View, ViewProps, ViewStyle } from "react-native";
import { NativeGesture } from "react-native-gesture-handler";
import { AnimatedRef, SharedValue } from "react-native-reanimated";
import * as NodeBuffer from "buffer";
declare namespace bitset_d_exports {
  export { BitSet, bitSetAdd, bitSetCapacity, bitSetGrow, bitSetHas, bitSetRemove, createBitSet };
}
type BitSet = Uint32Array;
declare const createBitSet: (sizeInBits: number) => BitSet;
declare const bitSetCapacity: (bs: BitSet) => number;
declare const bitSetAdd: (bs: BitSet, id: number) => void;
declare const bitSetHas: (bs: BitSet, id: number) => boolean;
declare const bitSetRemove: (bs: BitSet, id: number) => void;
declare const bitSetGrow: (oldBs: Uint32Array, requiredSizeInBits: number) => BitSet;
declare namespace callback_d_exports {
  export { asap, debounce, noop };
}
declare function debounce<F extends (...args: any[]) => any>(func: F, timeout: number): (...args: Parameters<F>) => Promise<unknown>;
declare const asap: (cb: AnyFunction) => void;
declare const noop: () => void;
//#endregion
//#region lib/modules/src/finders/filters/constants.d.ts
declare const FilterScopes: {
  readonly All: 1;
  readonly Uninitialized: 2;
  readonly Initialized: 4;
};
type FilterScope = (typeof FilterScopes)[keyof typeof FilterScopes];
type FilterScopeValue = number;
interface FilterInfo {
  Result: any;
  Scopes: FilterScope[];
}
interface DefaultFilterInfo extends FilterInfo {
  Result: any;
  Scopes: FilterScope[];
}
//#endregion
//#region lib/modules/src/finders/filters/utils.d.ts
type FilterResult<F> = F extends Filter<infer I> ? I['Result'] : never;
type FilterInfoOf<F> = F extends Filter<infer I> ? I : FilterInfo;
declare const FilterInfoBrand: unique symbol;
interface FilterBase<Info extends FilterInfo = DefaultFilterInfo> {
  (id: Metro.ModuleID, exports?: Metro.ModuleExports, initialized?: boolean): boolean;
  key: string;
  scopes: FilterScopeValue;
  readonly [FilterInfoBrand]?: Info;
}
type Filter<Info extends FilterInfo = DefaultFilterInfo> = FilterHelpers<Info> & FilterBase<Info>;
type MergeFilterInfo<I1 extends FilterInfo, I2 extends FilterInfo> = {
  Result: I1['Result'] & I2['Result'];
  Scopes: [...I1['Scopes'], ...I2['Scopes']];
};
type UnionFilterInfo<I1 extends FilterInfo, I2 extends FilterInfo> = {
  Result: I1['Result'] | I2['Result'];
  Scopes: [...I1['Scopes'], ...I2['Scopes']];
};
interface FilterHelpers<Info extends FilterInfo = DefaultFilterInfo> {
  keyAs<T extends FilterBase<any>>(this: T, key: string): T;
  and<T extends FilterBase<any>, F extends FilterBase<any>>(this: T, filter: F): Filter<MergeFilterInfo<Info, FilterInfoOf<F>>>;
  or<T extends Filter<Info>, F extends FilterBase<any>>(this: T, filter: F): Filter<UnionFilterInfo<Info, FilterInfoOf<F>>>;
  'new'(this: Filter<Info>): Filter<Info>;
  scope<T extends Filter<Info>, const S extends FilterScope[]>(this: T, ...scopes: S): Filter<Info & {
    Scopes: S;
  }>;
}
type FilterGenerator<G extends (...args: any[]) => Filter> = G & {
  keyFor(args: Parameters<G>): string;
  defaultScopesFor(args: Parameters<G>): FilterScopeValue;
};
declare function createFilterGenerator<A extends any[]>(filter: (args: A, id: Metro.ModuleID, exports: Metro.ModuleExports, initialized: boolean) => boolean, keyFor: (args: A) => string, defaultScopesFor?: ((args: A) => FilterScopeValue) | FilterScopeValue): FilterGenerator<(...args: A) => Filter>;
declare function createFilterGenerator<A extends any[]>(filter: (args: A, id: Metro.ModuleID) => boolean, keyFor: (args: A) => string, defaultScopesFor?: ((args: A) => FilterScopeValue) | FilterScopeValue): FilterGenerator<(...args: A) => Filter>;
//#endregion
//#region lib/modules/src/finders/filters/composite.d.ts
type AllOf = FilterGenerator<<F1 extends FilterBase, F2 extends FilterBase>(f1: F1, f2: F2) => Filter<MergeFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>>;
declare const allOf: (<F1 extends FilterBase, F2 extends FilterBase>(f1: F1, f2: F2) => Filter<MergeFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>) & {
  keyFor(args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]): string;
  defaultScopesFor(args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]): FilterScopeValue;
} & {
  keyFor: (args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]) => string;
  defaultScopesFor: (args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]) => FilterScopeValue;
};
type AnyOf = FilterGenerator<<F1 extends FilterBase, F2 extends FilterBase>(f1: F1, f2: F2) => Filter<UnionFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>>;
declare const anyOf: (<F1 extends FilterBase, F2 extends FilterBase>(f1: F1, f2: F2) => Filter<UnionFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>) & {
  keyFor(args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]): string;
  defaultScopesFor(args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]): FilterScopeValue;
} & {
  keyFor: (args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]) => string;
  defaultScopesFor: (args: [f1: FilterBase<DefaultFilterInfo>, f2: FilterBase<DefaultFilterInfo>]) => FilterScopeValue;
};
type NamespaceOnly = FilterGenerator<<F extends FilterBase>(filter: F) => Filter<FilterInfoOf<F>>>;
declare const namespaceOnly: (<F extends FilterBase>(filter: F) => Filter<FilterInfoOf<F>>) & {
  keyFor(args: [filter: FilterBase<DefaultFilterInfo>]): string;
  defaultScopesFor(args: [filter: FilterBase<DefaultFilterInfo>]): FilterScopeValue;
} & {
  keyFor: (args: [filter: FilterBase<DefaultFilterInfo>]) => string;
  defaultScopesFor: (args: [filter: FilterBase<DefaultFilterInfo>]) => FilterScopeValue;
};
type WithDefaultExport = FilterGenerator<{
  <F extends FilterBase>(filter: F): Filter<{
    Result: {
      default: FilterInfoOf<F>['Result'];
    };
    Scopes: FilterInfoOf<F>['Scopes'];
  }>;
  <Namespace extends object, F extends FilterBase = FilterBase>(filter: F): Filter<{
    Result: Namespace;
    Scopes: FilterInfoOf<F>['Scopes'];
  }>;
}>;
declare const withDefaultExport: {
  <F extends FilterBase>(filter: F): Filter<{
    Result: {
      default: FilterInfoOf<F>['Result'];
    };
    Scopes: FilterInfoOf<F>['Scopes'];
  }>;
  <Namespace extends object, F extends FilterBase = FilterBase<DefaultFilterInfo>>(filter: F): Filter<{
    Result: Namespace;
    Scopes: FilterInfoOf<F>['Scopes'];
  }>;
} & {
  keyFor(args: [filter: FilterBase<DefaultFilterInfo>]): string;
  defaultScopesFor(args: [filter: FilterBase<DefaultFilterInfo>]): FilterScopeValue;
} & {
  keyFor: (args: [filter: FilterBase<DefaultFilterInfo>]) => string;
  defaultScopesFor: (args: [filter: FilterBase<DefaultFilterInfo>]) => FilterScopeValue;
};
//#endregion
//#region lib/modules/src/finders/filters/dynamic.d.ts
interface ComparableDependencyMap extends Array<Metro.ModuleID | number | null | undefined | ComparableDependencyMap> {
  p?: boolean;
  r?: number;
  s?: number;
  n?: number;
  x?: number;
  u?: boolean;
  o?: boolean;
}
declare const withDependencies: WithDependencies;
type WithDependencies = FilterGenerator<<T>(deps: ComparableDependencyMap) => Filter<{
  Result: T;
  Scopes: [typeof FilterScopes.Uninitialized, typeof FilterScopes.Initialized];
}>> & {
  partial: typeof partial;
  relative: typeof relative;
  skip: typeof skip;
  last: typeof last;
  atLeast: typeof atLeast;
  atMost: typeof atMost;
  unordered: typeof unordered;
  ordered: typeof ordered;
};
declare function partial(deps: ComparableDependencyMap): ComparableDependencyMap;
declare function skip(amount: number, deps?: ComparableDependencyMap): ComparableDependencyMap;
declare function last(deps?: ComparableDependencyMap): ComparableDependencyMap;
declare function atLeast(count: number, deps?: ComparableDependencyMap): ComparableDependencyMap;
declare function atMost(count: number, deps?: ComparableDependencyMap): ComparableDependencyMap;
declare function ordered(deps: ComparableDependencyMap): ComparableDependencyMap;
declare function unordered(deps: ComparableDependencyMap): ComparableDependencyMap;
declare function relative(magnitude: Metro.ModuleID, root?: boolean): number;
declare namespace index_d_exports {
  export { AllOf, AnyOf, ComparableDependencyMap, DefaultFilterInfo, Filter, FilterBase, FilterGenerator, FilterHelpers, FilterInfo, FilterInfoOf, FilterResult, FilterScope, FilterScopeValue, FilterScopes, MergeFilterInfo, NamespaceOnly, UnionFilterInfo, WithDefaultExport, WithName, WithProps, WithSingleProp, WithoutProps, allOf, anyOf, createFilterGenerator, namespaceOnly, withDefaultExport, withDependencies, withName, withProps, withSingleProp, withoutProps };
}
type FilterRequiringExports<T> = Filter<{
  Result: T;
  Scopes: [typeof FilterScopes.Initialized];
}>;
declare const withProps: WithProps;
type WithProps = FilterGenerator<<T extends Record<string, any> = Record<string, any>>(prop: keyof T, ...props: Array<keyof T>) => FilterRequiringExports<T>>;
declare const withoutProps: WithoutProps;
type WithoutProps = FilterGenerator<<T extends Record<string, any>>(prop: string, ...props: string[]) => FilterRequiringExports<T>>;
declare const withSingleProp: WithSingleProp;
type WithSingleProp = FilterGenerator<<T extends Record<string, any>>(prop: keyof T) => FilterRequiringExports<T>>;
declare const withName: WithName;
type WithName = FilterGenerator<<T extends object = object>(name: string) => FilterRequiringExports<T>>;
declare namespace lazy_d_exports {
  export { FunctionKey, LazyApply, LazyHookOptions, LazyModule, LazySource, lazyModule, lazyModules };
}
interface LazyHookOptions extends HookOptions {
  optional?: boolean;
}
type FunctionKey<T> = { [K in keyof T]-?: [Extract<T[K], UnknownFunction>] extends [never] ? never : K; }[keyof T];
type FunctionAt<T, K extends keyof T> = Extract<T[K], UnknownFunction>;
type LazyApply<T> = (value: T) => UnpatchFunction | void;
type LazySource<T> = (emit: (value: T) => void) => () => void;
declare class LazyModule<T> {
  readonly every: boolean;
  readonly name: string;
  private readonly source;
  private readonly values;
  private readonly appliers;
  private stop;
  constructor(source: LazySource<T>, every: boolean, name: string);
  use(apply: LazyApply<T>): UnpatchFunction;
  prop<K extends keyof T>(key: K): LazyModule<NonNullable<T[K]>>;
  before<K extends FunctionKey<T>>(key: K, hook: BeforeHook<FunctionAt<T, K>>, options?: LazyHookOptions): UnpatchFunction;
  instead<K extends FunctionKey<T>>(key: K, hook: InsteadHook<FunctionAt<T, K>>, options?: LazyHookOptions): UnpatchFunction;
  after<K extends FunctionKey<T>>(key: K, hook: AfterHook<FunctionAt<T, K>>, options?: LazyHookOptions): UnpatchFunction;
  private patch;
  private emit;
  private run;
  private undo;
}
declare function lazyModule<F extends Filter>(filter: F): LazyModule<FilterResult<F>>;
declare function lazyModules<F extends Filter>(filter: F): LazyModule<FilterResult<F>>;
declare namespace object_d_exports {
  export { cloneDeep, defineLazyProperties, defineLazyProperty, isObject, mergeDeep };
}
declare function isObject(val: any): val is AnyObject;
declare function cloneDeep<T>(source: T, cache?: WeakMap<WeakKey, any>): T;
declare function mergeDeep(target: AnyObject, source: AnyObject): AnyObject;
declare function defineLazyProperty<T extends object, K extends keyof T>(target: T, property: K, loader: () => T[K]): T;
declare function defineLazyProperties<T extends object>(target: T, loaders: Partial<Record<keyof T, () => T[keyof T]>>): T;
declare namespace tree_d_exports {
  export { FindInTreeOptions, SearchFilter, SearchTree, findInTree };
}
type SearchTree = Record<string, any>;
type SearchFilter = (tree: SearchTree) => boolean;
interface FindInTreeOptions {
  walkable?: Set<string>;
  ignore?: Set<string>;
  maxDepth?: number;
}
declare function findInTree<F extends SearchFilter>(tree: SearchTree, filter: F, opts?: FindInTreeOptions): ExtractPredicate<F> | undefined;
declare namespace react_d_exports {
  export { findInReactFiber, useIsFirstRender, useReRender };
}
declare function useIsFirstRender(): boolean;
declare function useReRender(): import("react").ActionDispatch<[]>;
declare function findInReactFiber<F extends SearchFilter>(fiber: ReactElement, filter: F): ExtractPredicate<F> | undefined;
//#endregion
//#region lib/discord/src/types/api.d.ts
declare module '@huecord/plugins/types' {
  interface InitPluginApi<O extends PluginApiExtensionsOptions> {
    logger: DiscordModules.Logger;
  }
}
//#endregion
//#region lib/discord/src/types/polyfills.d.ts
declare global {
  var Buffer: typeof NodeBuffer.Buffer;
}
//#endregion
//#region lib/discord/src/types/index.d.ts
declare namespace DiscordModules {
  namespace Flux {
    interface DispatcherPayload {
      type: string;
      [key: PropertyKey]: any;
    }
    type DispatcherDependency = any;
    interface StoreChangeCallbacks {
      add(cb: () => void): void;
      addConditional(cb: () => boolean): void;
      listeners: Set<() => void>;
      remove(cb: () => void): void;
      has(cb: () => void): boolean;
      hasAny(): boolean;
      invokeAll(): void;
    }
    type Store<T = object> = T & {
      addChangeListener(cb: () => void): void;
      removeChangeListener(cb: () => void): void;
      addReactChangeListener(cb: () => void): void;
      removeReactChangeListener(cb: () => void): void;
      addConditionalChangeListener(cb: () => boolean): void;
      callback(cb: () => void): void;
      throttledCallback(): unknown;
      getName(): string;
      __getLocalVars?(): object;
      _changeCallbacks: StoreChangeCallbacks;
      _isInitialized: boolean;
      _version: number;
      _reactChangeCallbacks: StoreChangeCallbacks;
      _dispatchToken: string;
    };
    interface Dispatcher {
      _actionHandlers: unknown;
      _interceptors?: ((payload: DispatcherPayload) => undefined | boolean)[];
      _currentDispatchActionType: undefined | string;
      _processingWaitQueue: boolean;
      _subscriptions: Record<string, Set<(payload: DispatcherPayload) => void>>;
      _waitQueue: unknown[];
      addDependencies(node1: DispatcherDependency, node2: DispatcherDependency): void;
      dispatch(payload: DispatcherPayload): Promise<void>;
      flushWaitQueue(): void;
      isDispatching(): boolean;
      register(name: string, actionHandler: Record<string, (e: DispatcherPayload) => void>, storeDidChange: (e: DispatcherPayload) => boolean): string;
      setInterceptor(interceptor?: (payload: DispatcherPayload) => undefined | boolean): void;
      subscribe(actionType: string, callback: (payload: DispatcherPayload) => void): void;
      unsubscribe(actionType: string, callback: (payload: DispatcherPayload) => void): void;
      wait(cb: () => void): void;
    }
  }
  namespace AppStartPerformance {
    type MarkArgs = [emoji: string, log: string, delta?: number];
  }
  interface AppStartPerformance {
    mark(...args: AppStartPerformance.MarkArgs): void;
    markAndLog(logger: Logger, ...args: AppStartPerformance.MarkArgs): void;
    [index: string]: unknown;
  }
  interface Constants {
    [K: string]: string | number | boolean | null | AnyFunction | Constants;
  }
  class Logger {
    constructor(tag: string);
    logDangerously(...args: unknown[]): void;
    log(...args: unknown[]): void;
    error(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    info(...args: unknown[]): void;
    time(...args: unknown[]): void;
    trace(...args: unknown[]): void;
    fileOnly(...args: unknown[]): void;
    verboseDangerously(...args: unknown[]): void;
    verbose(...args: unknown[]): void;
  }
  namespace Actions {
    interface AlertActionCreators {
      openAlert(key: string, alert: ReactElement, onDismiss?: () => unknown, options?: {
        dismissable?: boolean;
      }): void;
      dismissAlert(key: string): void;
      dismissAlerts(): void;
      useAlertStore(): unknown;
    }
    interface ToastActionCreators {
      open(key: string, options: {
        text: ReactNode;
        icon?: Components.BaseIconImage | {
          alt: string;
          src: string;
          type: 'emoji';
        } | {
          alt: string;
          src: string;
          type: 'avatar';
        } | {
          name: string;
          src: string | null;
          type: 'guild';
        };
        iconColor?: any;
        secondaryIconColor?: any;
        variant?: 'default' | 'success' | 'critical';
        duration?: number;
      }): void;
      open(options: {
        key: string;
        content?: string;
        icon?: number | FC;
        IconComponent?: Components.BaseIconImage;
        iconColor?: string;
        containerStyle?: ViewStyle;
        toastDurationMs?: number;
      }): void;
      close(): void;
    }
    interface ActionSheetActionCreators {
      openLazy<T extends ComponentType<any>>(sheet: Promise<{
        default: T;
      }>, key: string, props: {
        impressionName?: string;
        impressionProperties?: AnyObject;
        backdropKind?: string;
        disableHapticOnOpen?: boolean;
        appEntryKey?: string;
      } & ComponentProps<T>, stackingBehavior?: 'replaceTopSheet' | 'replaceAll' | 'stack'): void;
      hideActionSheet(key?: string): void;
      hideAllActionSheets(): void;
      setActionSheetZIndex(zIndex: number): void;
      resetActionSheetsForAppEntryKey(appEntryKey: string): void;
    }
  }
  namespace Components {
    namespace Styles {
      type TextType = 'heading' | 'text';
      type BasicTextSize = 'sm' | 'md' | 'lg';
      type BasicTextSizeWithExtraLarges = BasicTextSize | 'xl' | 'xxl';
      type TextSize = BasicTextSizeWithExtraLarges | 'xs' | 'xxs';
      type TextWeight = 'normal' | 'medium' | 'semibold' | 'bold';
      type TextWeightWithExtraBold = TextWeight | 'extrabold';
      type RedesignTextCategory = 'message-preview' | 'channel-title';
      type TextVariant = `heading-${BasicTextSizeWithExtraLarges}/${TextWeightWithExtraBold}` | `text-${TextSize}/${TextWeight}` | `display-${BasicTextSize}` | `redesign/${RedesignTextCategory}/${TextWeight}` | 'redesign/heading-18/bold' | 'redesign/heading-18/semibold' | 'eyebrow';
      type TextStyleSheet = Record<TextVariant, TextStyle>;
      type CreateStylesFunction = <const S extends Record<string, TextStyle | ViewStyle | ImageStyle>>(styles: S) => () => S;
    }
    type UseTooltipFunction = (ref: RefObject<View | null>, props: UseTooltipFunctionProps) => unknown;
    interface UseTooltipFunctionProps {
      label: string;
      position?: 'top' | 'bottom';
      visible?: boolean;
      onPress?: () => void;
    }
    interface BaseButtonProps extends PressableProps, RefAttributes<View> {
      disabled?: boolean;
      size?: ButtonSize;
      variant?: 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'active' | 'expressive' | 'primary-overlay' | 'secondary-overlay';
      loading?: boolean;
      grow?: boolean;
      scaleAmountInPx?: number;
    }
    interface ButtonProps extends BaseButtonProps {
      icon?: number;
      loading?: boolean;
      iconPosition?: 'start' | 'end';
      renderIcon?(): ReactNode;
      renderRightIcon?(): ReactNode;
      renderShine?(): ReactNode;
      renderLinearGradient?(): ReactNode;
      cornerRadius?: number;
      textStyle?: TextStyle;
      loadingColorLight?: string;
      loadingColorDark?: string;
      text: string;
    }
    type ButtonSize = 'sm' | 'md' | 'lg';
    type Button = FC<ButtonProps>;
    interface IconButtonProps extends BaseButtonProps {
      icon: number;
      label?: string;
    }
    type IconButton = FC<IconButtonProps>;
    interface ImageButtonProps extends BaseButtonProps {
      image: ImageSourcePropType;
    }
    type ImageButton = FC<ImageButtonProps>;
    interface FloatingActionButtonProps {
      icon: number;
      onPress: () => void;
      disabled?: boolean;
      positionBottom?: number;
      accessibilityLabel?: string;
    }
    type FloatingActionButton = FC<FloatingActionButtonProps>;
    interface StackProps extends ViewProps {
      spacing?: number;
      align?: ViewStyle['alignItems'];
      justify?: ViewStyle['justifyContent'];
      direction?: 'vertical' | 'horizontal';
    }
    type Stack = FC<StackProps>;
    interface CardProps extends ViewProps {
      start?: boolean;
      end?: boolean;
      variant?: 'primary' | 'secondary' | 'transparent';
      border?: 'faint' | 'normal' | 'strong' | 'subtle' | 'none';
      shadow?: 'none' | 'low' | 'medium' | 'high' | 'border' | 'ledge';
      children: ReactNode;
    }
    type Card = FC<CardProps>;
    interface TextFieldProps {
      onChange?: (value: string) => void;
      onBlur?: () => void;
      onFocus?: () => void;
      leadingIcon?: FC;
      trailingIcon?: FC;
      leadingText?: string;
      trailingText?: string;
      description?: string;
      errorMessage?: string;
      isDisabled?: boolean;
      focusable?: boolean;
      editable?: boolean;
      status?: TextFieldStatus;
      defaultValue?: string;
      value?: string;
      placeholder?: string;
      placeholderTextColor?: string;
      maxLength?: number;
      multiline?: boolean;
      autoFocus?: boolean;
      secureTextEntry?: boolean;
      returnKeyType?: TextInputProps$1['returnKeyType'];
      isClearable?: boolean;
      clearable?: boolean;
      onClear?: () => void;
      size?: TextFieldSize;
      style?: StyleProp<ViewStyle>;
    }
    type TextFieldSize = 'sm' | 'md' | 'lg';
    type TextFieldStatus = 'default' | 'error';
    interface TextInputProps extends TextFieldProps {
      label?: string;
    }
    interface TextAreaProps extends Omit<TextInputProps, 'multiline'> {}
    type TextInput = FC<TextInputProps>;
    type TextField = FC<TextFieldProps>;
    type TextArea = FC<TextAreaProps>;
    interface FormSwitchProps extends ViewProps {
      value: boolean;
      onValueChange(value: boolean): void;
      disabled?: boolean;
    }
    type FormSwitch = FC<FormSwitchProps>;
    interface FormRadioProps {
      selected: boolean | null;
    }
    type FormRadio = FC<FormRadioProps>;
    interface CheckboxProps {
      checked: boolean;
      description?: string;
      label?: string;
      onToggle?: (checked: boolean) => void;
      required?: boolean;
    }
    type Checkbox = FC<CheckboxProps>;
    interface ActionSheetProps {
      scrollable?: boolean;
      startExpanded?: boolean;
      handleDisabled?: boolean;
      showGradient?: boolean;
      startHeight?: number;
      maxHeight?: number;
      containerHeight?: number;
      contentHeight?: number;
      backdropOpacity?: number;
      children?: ReactNode;
      header?: ReactNode;
      footer?: ReactNode;
      extraContent?: ReactNode;
      backdropChildren?: ReactNode;
      handleComponent?: ComponentType<any> | null;
      backgroundComponent?: ComponentType<any>;
      bodyStyles?: StyleProp<ViewStyle>;
      contentStyles?: StyleProp<ViewStyle>;
      backgroundStyles?: StyleProp<ViewStyle>;
      borderGradient?: string[] | Record<string, any>;
      onExpand?: () => void;
      onDismiss?: () => void;
      animatedIndex?: unknown;
      keyboardShouldPersistTaps?: 'always' | 'never' | 'handled' | boolean;
      dismissAccessibilityLabel?: string;
    }
    type ActionSheet = ForwardRefExoticComponent<ActionSheetProps & RefAttributes<{
      expandActionSheet(): void;
      closeActionSheet(force?: boolean): void;
      collapseActionSheet(): void;
      snapToIndex(index: number): void;
    }>>;
    type BottomSheet = ActionSheet;
    interface ActionSheetCloseButtonProps extends Pick<ComponentProps<IconButton>, 'variant' | 'onPress'> {}
    type ActionSheetCloseButton = FC<ActionSheetCloseButtonProps>;
    type ActionSheetRow = TableRow;
    type ActionSheetRowIcon = TableRowIcon;
    type ActionSheetRowGroup = TableRowGroup;
    type ActionSheetSwitchRow = TableSwitchRow;
    interface BottomSheetTitleHeaderProps {
      leading?: ReactNode;
      title: string;
      subtitle?: string;
      trailing?: ReactNode;
    }
    type BottomSheetTitleHeader = FC<BottomSheetTitleHeaderProps>;
    type IconSize = 'extraSmall10' | 'extraSmall' | 'small' | 'small20' | 'medium' | 'large' | 'custom' | 'refreshSmall16' | 'small14';
    type TableRowVariant = 'default' | 'danger';
    interface TableCheckboxRowProps extends Omit<TableRowProps, 'trailing'> {
      checked: boolean;
      value: string;
    }
    type TableCheckboxRow = FC<TableCheckboxRowProps>;
    interface TableRadioGroupProps<T = string> extends TableRowGroupProps {
      children: ReactNode;
      onChange: (value: T) => void;
      value?: T;
      defaultValue?: T;
    }
    interface TableRadioRowProps<T = any> extends TableRowProps {
      label: string;
      value: T;
    }
    function TableRadioGroup<T>(props: TableRadioGroupProps<T>): ReactElement;
    function TableRadioRow<T>(props: TableRadioRowProps<T>): ReactElement;
    interface TableRowProps {
      label: ReactNode;
      subLabel?: ReactNode;
      icon?: ReactNode;
      trailing?: ReactNode;
      arrow?: boolean;
      onPress?: PressableProps['onPress'];
      disabled?: boolean;
      draggable?: boolean;
      dragHandlePressableProps?: PressableProps;
      labelLineClamp?: number;
      subLabelLineClamp?: number;
      start?: boolean;
      end?: boolean;
      variant?: TableRowVariant;
    }
    interface TableRow extends FC<TableRowProps> {
      Arrow: FC;
      Icon: TableRowIcon;
      Group: TableRowGroup;
      TrailingText: TableRowTrailingText;
    }
    interface TableSwitchRowProps extends Omit<TableRowProps, 'trailing'> {
      accessibilityHint?: string;
      value: boolean;
      onValueChange(value: boolean): void;
    }
    type TableSwitchRow = FC<TableSwitchRowProps>;
    interface TableRowGroupProps {
      title?: string;
      description?: string;
      hasIcons?: boolean;
      accessibilityLabel?: string;
      accessibilityRole?: string;
      children: ReactNode;
    }
    type TableRowGroup = FC<TableRowGroupProps>;
    interface TableRowGroupTitleProps {
      title: string;
    }
    type TableRowGroupTitle = FC<TableRowGroupTitleProps>;
    type TableRowIconVariant = 'default' | 'danger' | 'secondary' | 'translucent';
    interface TableRowIconProps {
      source?: ImageSourcePropType;
      IconComponent?: BaseIconImage;
      variant?: TableRowIconVariant;
    }
    type TableRowIcon = FC<TableRowIconProps>;
    interface TableRowTrailingTextProps {
      text: string;
    }
    type TableRowTrailingText = FC<TableRowTrailingTextProps>;
    interface AlertModalProps {
      title?: ReactNode;
      content?: ReactNode;
      extraContent?: ReactNode;
      actions?: ReactNode;
    }
    type AlertModal = FC<AlertModalProps>;
    type AlertActionButton = Button;
    interface ContextMenuProps {
      title: ReactNode;
      triggerOnLongPress?: boolean;
      items: Array<ContextMenuItem | ContextMenuItem[]>;
      align?: 'left' | 'right' | 'above' | 'below';
      children: (props: Partial<BaseButtonProps>) => ReactNode;
    }
    type ContextMenu = FC<ContextMenuProps>;
    interface ContextMenuItem {
      label: string;
      IconComponent?: BaseIconImage;
      variant?: 'default' | 'destructive';
      action(): void;
    }
    interface TextProps extends TextProps$1 {
      variant?: Styles.TextVariant;
      color?: string;
      style?: StyleProp<TextStyle>;
      lineClamp?: number;
      ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
      tabularNumbers?: boolean;
      children?: ReactNode;
    }
    type Text = FC<TextProps>;
    interface IntlLinkProps {
      target: string;
      children?: ReactNode;
    }
    type IntlLink = FC<IntlLinkProps>;
    interface SliderProps {
      step: number;
      value: number;
      minimumValue: number;
      maximumValue: number;
      onValueChange: (value: number) => void;
      onSlidingStart?: () => void;
      onSlidingComplete?: (value: number) => void;
      startIcon?: ReactNode;
      endIcon?: ReactNode;
    }
    type Slider = FC<SliderProps>;
    interface NavigatorHeaderProps {
      icon?: ReactNode;
      title: string;
      subtitle?: string;
    }
    type NavigatorHeader = FC<NavigatorHeaderProps>;
    interface LayerScopeProps {
      children?: ReactNode;
      zIndex?: number;
    }
    type LayerScope = FC<LayerScopeProps>;
    interface SegmentedControlItem {
      id: string;
      label: string;
      page?: ReactNode;
      count?: number;
      icon?: ReactNode;
    }
    interface UseSegmentedControlStateFunctionProps {
      items: SegmentedControlItem[];
      pageWidth: number;
      defaultIndex?: number;
      itemSpacing?: number;
      onPageChange?: (index: number) => void;
      onPageChangeStart?: (index: number, commit: () => void) => void;
      onSetActiveIndex?: (index: number) => void;
    }
    interface SegmentedControlState {
      activeIndex: SharedValue<number>;
      visiblePageRange: SharedValue<[start: number, end: number]>;
      pagerRef: AnimatedRef<ScrollView>;
      scrollTarget: SharedValue<number>;
      scrollOverflow: SharedValue<number>;
      scrollOffset: SharedValue<number>;
      items: SegmentedControlItem[];
      itemDimensions: SharedValue<LayoutRectangle[]>;
      itemSpacing: number;
      pageWidth: number;
      pressedIndex: SharedValue<number>;
      onPageChangeRef: RefObject<((index: number) => void) | undefined>;
      setActiveIndex(index: number, hapticFeedback?: boolean, immediate?: boolean): void;
      setItemDimensions(index: number, dimensions: LayoutRectangle): void;
      useReducedMotion: boolean;
    }
    type UseSegmentedControlStateFunction = (props: UseSegmentedControlStateFunctionProps) => SegmentedControlState;
    interface TabsProps {
      state: SegmentedControlState;
      grow?: boolean;
      formatCount?: (count: number) => string;
      simultaneousHandlers?: NativeGesture;
      onScrollWorklet?: (offsetX: number) => void;
      onEndDrag?: () => void;
      variant?: 'gradient-background';
    }
    type Tabs = FC<TabsProps>;
    interface SegmentedControlPagesProps {
      state: SegmentedControlState;
      style?: StyleProp<ViewStyle>;
      bounces?: boolean;
      nativeGesture?: NativeGesture;
      onScrollWorklet?: (event: NativeScrollEvent) => void;
      onBeginDragWorklet?: (event: NativeScrollEvent) => void;
      onEndDragWorklet?: (event: NativeScrollEvent) => void;
    }
    type SegmentedControlPages = FC<SegmentedControlPagesProps>;
    interface SegmentedControlProps {
      state: SegmentedControlState;
      variant?: 'default' | 'experimental_Small' | 'experimental_Large';
      keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
    }
    type SegmentedControl = FC<SegmentedControlProps>;
    interface BaseIconImageProps extends ImageProps {
      size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg';
      color?: ColorValue | any;
    }
    type BaseIconImage = FC<BaseIconImageProps>;
  }
  namespace Modules {
    namespace Settings {
      export interface SettingListRenderer {
        SettingsList: SettingsList;
        SearchableSettingsList: SearchableSettingsList;
      }
      export interface SettingsListProps {
        containerStyle?: StyleProp<ViewStyle>;
        initialSetting?: string;
        node: {
          type: 'list';
          ListHeaderComponent?: ComponentType;
          ListFooterComponent?: ComponentType;
          sections: Array<{
            label?: string | ReactNode;
            settings: string[];
            subLabel?: string | ReactNode;
          }>;
        };
      }
      export type SettingsList = MemoExoticComponent<FC<SettingsListProps>>;
      export type SearchableSettingsList = MemoExoticComponent<FC<SettingsListProps>>;
      export interface SettingsSection {
        label: string;
        settings: string[];
        index?: number;
      }
      interface BaseSettingsItem {
        useTitle: () => string;
        parent: string | null;
        unsearchable?: boolean;
        variant?: Components.TableRowProps['variant'];
        IconComponent?: Components.BaseIconImage;
        usePredicate?: () => boolean;
        useTrailing?: () => ReactNode;
        useDescription?: () => string;
        useIsDisabled?: () => boolean;
      }
      export interface PressableSettingsItem extends BaseSettingsItem {
        type: 'pressable';
        withArrow?: boolean;
        onPress?: () => void;
      }
      export interface ToggleSettingsItem extends BaseSettingsItem {
        type: 'toggle';
        useValue: () => boolean;
        onValueChange?: (value: boolean) => void;
      }
      export interface RouteSettingsItem extends BaseSettingsItem {
        type: 'route';
        screen: {
          route: string;
          getComponent(): ComponentType<StackScreenProps<ReactNavigationParamList>>;
        };
      }
      export interface StaticSettingsItem extends BaseSettingsItem {
        type: 'static';
      }
      export type SettingsItem = PressableSettingsItem | ToggleSettingsItem | RouteSettingsItem | StaticSettingsItem;
      export {};
    }
  }
  namespace Utils {
    namespace TypedEventEmitter {
      type DefaultEventMap = [never];
      type EventMap<T> = Record<keyof T, any[]> | DefaultEventMap;
      type Listener<T, K extends keyof T> = T[K] extends any[] ? (...args: T[K]) => void : never;
    }
    class TypedEventEmitter<T extends Record<string, any[]> = Record<string, any[]>> {
      emitter: TypedEventEmitter<T> & {
        setMaxListeners(n: number): void;
        getMaxListeners(): number;
        prependListener<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): TypedEventEmitter<T>;
        prependOnceListener<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): TypedEventEmitter<T>;
        listeners<K extends keyof T>(event: K): TypedEventEmitter.Listener<T, K>[];
        rawListeners<K extends keyof T>(event: K): TypedEventEmitter.Listener<T, K>[];
        eventNames(): (keyof T)[];
      };
      addListener<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): this;
      on<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): this;
      once<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): this;
      removeListener<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): this;
      off<K extends keyof T>(event: K, listener: TypedEventEmitter.Listener<T, K>): this;
      removeAllListeners(event?: keyof T): this;
      emit<K extends keyof T>(event: K, ...args: T[K]): boolean;
      listenerCount<K extends keyof T>(event: K, listener?: TypedEventEmitter.Listener<T, K>): number;
    }
  }
}
declare namespace discord_d_exports {
  export { WithGeneratedIconComponent, lookupGeneratedIconComponent, withGeneratedIconComponent };
}
type WithGeneratedIconComponent = FilterGenerator<<N extends string>(name: N, ...assets: string[]) => Filter<{
  Result: { [K in N]: DiscordModules.Components.BaseIconImage; };
  Scopes: [typeof FilterScopes.Uninitialized, typeof FilterScopes.Initialized];
}>>;
declare const withGeneratedIconComponent: WithGeneratedIconComponent;
declare function lookupGeneratedIconComponent<N extends string>(...names: [N, ...string[]]): DiscordModules.Components.BaseIconImage | undefined;
//#endregion
//#region lib/utils/src/types.d.ts
type Nullish = null | undefined;
type If<T, Then, Else> = T extends true ? Then : Else;
type Not<T extends boolean> = T extends true ? false : true;
type AnyObject = Record<PropertyKey, any>;
type AnyFunction = (...args: any[]) => any;
type LogicalOr<T1, T2> = T1 extends true ? true : T2 extends true ? true : false;
type LogicalAnd<T1, T2> = T1 extends true ? T2 extends true ? true : false : false;
type DeepPartial<T> = { [K in keyof T]?: T[K] extends AnyObject ? DeepPartial<T[K]> : T[K]; };
type ExtractPredicate<T> = T extends ((arg: any) => arg is infer R) ? R : never;
type KeyWithType<O extends AnyObject, T> = { [K in keyof O]: O[K] extends T ? K : never; }[keyof O];
interface PreInitPluginApiUtils {
  bitset: typeof bitset_d_exports;
  callback: typeof callback_d_exports;
  error: typeof error_d_exports;
  modules: {
    lazy: typeof lazy_d_exports;
  };
  object: typeof object_d_exports;
  promise: typeof promise_d_exports;
  proxy: typeof proxy_d_exports;
  tree: typeof tree_d_exports;
  react: typeof react_d_exports;
  discord: unknown;
}
interface PluginApiUtils extends PreInitPluginApiUtils {
  discord: typeof discord_d_exports;
}
declare module '@huecord/plugins/types' {
  interface UnscopedPreInitPluginApi {
    utils: PreInitPluginApiUtils;
  }
  interface UnscopedInitPluginApi {
    utils: PluginApiUtils;
  }
}
//#endregion
//#region lib/modules/src/types.d.ts
declare namespace Metro {
  type DependencyMap = Array<ModuleID>;
  type FactoryFn = (global: object, require: RequireFn, metroImportDefault: RequireFn, metroImportAll: RequireFn, moduleObject: Module, exports: ModuleExports, dependencyMap: DependencyMap) => void;
  type RegisterSegmentFn = (segmentId: number, moduleDefiner: (moduleId: ModuleID) => void, moduleIds?: ReadonlyArray<ModuleID> | null) => void;
  type ModuleID = number;
  interface ModuleDefinition<Initialized = boolean> {
    dependencyMap: If<Initialized, undefined, DependencyMap>;
    error?: any;
    factory: If<Initialized, undefined, FactoryFn>;
    hasError: boolean;
    importedAll: ModuleExports;
    importedDefault: ModuleExports;
    isInitialized: boolean;
    publicModule: Module;
  }
  type Module = {
    id?: ModuleID;
    exports: ModuleExports;
  };
  type ModuleList = Map<ModuleID, ModuleDefinition>;
  type RequireFn = (id: ModuleID) => ModuleExports;
  type DefineFn = (factory: FactoryFn, moduleId: ModuleID, dependencyMap: DependencyMap) => void;
  type ClearFn = () => ModuleList;
  interface Require extends RequireFn {
    importDefault: RequireFn;
    importAll: RequireFn;
  }
  type ModuleExports = any;
}
declare namespace HueCordMetro {
  type Module = {
    id: Metro.ModuleID;
    exports: Metro.ModuleExports;
  };
  type ModuleDefinition<Initialized = boolean> = {
    flags: number;
    module?: Module;
    factory: If<Initialized, undefined, () => void>;
    importedAll?: Metro.ModuleExports;
    error?: If<Initialized, undefined, any>;
  };
  type ModuleList = Map<Metro.ModuleID, ModuleDefinition>;
}
type MaybeDefaultExportMatched<T> = T | {
  default: T;
};
//#endregion
export { WithDefaultExport as $, isObject as A, WithProps as B, FindInTreeOptions as C, cloneDeep as D, findInTree as E, LazyModule as F, withProps as G, WithoutProps as H, LazySource as I, ComparableDependencyMap as J, withSingleProp as K, lazyModule as L, FunctionKey as M, LazyApply as N, defineLazyProperties as O, LazyHookOptions as P, NamespaceOnly as Q, lazyModules as R, useReRender as S, SearchTree as T, index_d_exports as U, WithSingleProp as V, withName as W, AllOf as X, withDependencies as Y, AnyOf as Z, lookupGeneratedIconComponent as _, FilterScopes as _t, AnyObject as a, FilterBase as at, findInReactFiber as b, noop as bt, If as c, FilterInfoOf as ct, LogicalOr as d, UnionFilterInfo as dt, allOf as et, Not as f, createFilterGenerator as ft, WithGeneratedIconComponent as g, FilterScopeValue as gt, PreInitPluginApiUtils as h, FilterScope as ht, AnyFunction as i, Filter as it, mergeDeep as j, defineLazyProperty as k, KeyWithType as l, FilterResult as lt, PluginApiUtils as m, FilterInfo as mt, MaybeDefaultExportMatched as n, namespaceOnly as nt, DeepPartial as o, FilterGenerator as ot, Nullish as p, DefaultFilterInfo as pt, withoutProps as q, Metro as r, withDefaultExport as rt, ExtractPredicate as s, FilterHelpers as st, HueCordMetro as t, anyOf as tt, LogicalAnd as u, MergeFilterInfo as ut, withGeneratedIconComponent as v, asap as vt, SearchFilter as w, useIsFirstRender as x, DiscordModules as y, debounce as yt, WithName as z };