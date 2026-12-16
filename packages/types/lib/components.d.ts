import { y as DiscordModules } from "../types-CQfx9DeO.js";
import FormSwitch from "./components/FormSwitch.js";
import Page from "./components/Page.js";
import SearchInput from "./components/SearchInput.js";
import TableRowAssetIcon from "./components/TableRowAssetIcon.js";
import { ReactNode } from "react";
import { ViewProps } from "react-native";
//#region lib/components/src/Checkbox.d.ts
declare function Checkbox({ disabled, ...rest }: DiscordModules.Components.CheckboxProps & {
  disabled?: boolean;
} & ViewProps): import("react").JSX.Element;
//#endregion
//#region lib/components/src/SheetHeader.d.ts
interface SheetHeaderProps {
  title: string;
  action?: ReactNode;
  aligned?: 'left' | 'right';
}
declare function SheetHeader({ title, action, aligned }: SheetHeaderProps): import("react").JSX.Element;
//#endregion
export { Checkbox, FormSwitch, Page, SearchInput, SheetHeader, TableRowAssetIcon };