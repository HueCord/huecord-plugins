import { y as DiscordModules } from "./types-CQfx9DeO.js";
import { _t as PluginSource } from "./index-Do1DnpTY.js";
declare namespace repositories_d_exports {
  export { DownloadProgressEvent, InstallPlan, InstallPlanAction, PlanOptions, PlanTarget, PluginUpdate, Repo, RepoConfigEntry, RepoPluginListing, RepoStateEvent, ResolveIssue, VersionCandidate, breakingIssuesOf, installFromRepo, listRepoPlugins, listRepos, listUpdates, planInstall, refreshAllRepos, refreshRepo, registerRepositoryEvents, repoEvents, selectSafeUpdates, setPluginHeld, setRepos, updateAllPlugins, updatePlugins };
}
interface DownloadProgressEvent {
  id: string;
  version: string;
  repo: string;
  received: number;
  total: number;
  index: number;
  count: number;
}
interface RepoStateEvent {
  url: string;
  state: 'refreshing' | 'ready' | 'error';
  error?: string;
}
declare const repoEvents: DiscordModules.Utils.TypedEventEmitter<{
  downloadProgress: [DownloadProgressEvent];
  repoState: [RepoStateEvent];
}>;
declare function registerRepositoryEvents(): void;
interface Repo {
  url: string;
  enabled: boolean;
  internal: boolean;
  name: string | null;
  description: string | null;
  icon: string | null;
}
interface RepoConfigEntry {
  url: string;
  enabled?: boolean;
}
declare function listRepos(): Promise<Repo[]>;
declare function setRepos(config: RepoConfigEntry[]): Promise<null>;
declare function refreshRepo(url: string): Promise<Repo>;
declare function refreshAllRepos(): Promise<{
  refreshed: Repo[];
  errors: {
    url: string;
    error: unknown;
  }[];
}>;
interface RepoPluginListing {
  id: string;
  name: string;
  description: string;
  author: string;
  contributors?: string[];
  icon: string | null;
  channels: Record<string, string>;
  order: string[];
  versions: Record<string, {
    url: string | null;
    sha256: string | null;
    size: number;
    dependencies: Record<string, {
      version: string;
      optional: boolean;
    }>;
  }>;
}
interface InstallPlanAction {
  id: string;
  version: string;
  url: string;
  sha256: string;
  size: number;
  repo: string;
  channel: string;
  hold: boolean | null;
  replaces: string | null;
  channelVersion: string | null;
  dependents: {
    id: string;
    optional: boolean;
    range: string;
  }[];
  candidates: Record<string, Record<string, VersionCandidate>>;
}
interface VersionCandidate {
  breaks: string[];
}
interface InstallPlan {
  actions: InstallPlanAction[];
  warnings: ResolveIssue[];
}
type ResolveIssue = {
  message: string;
} & ({
  type: 'upToDate';
  id: string;
  version: string;
} | {
  type: 'downgrade';
  id: string;
  from: string;
  to: string;
} | {
  type: 'breaks';
  id: string;
  version: string;
  dependent: string;
  range: string;
  fixedBy: string | null;
} | {
  type: 'conflict';
  id: string;
  version: string;
  dependent: string;
  dependentVersion: string;
  range: string;
} | {
  type: 'unresolved';
  id: string;
  dependent: string;
  dependentVersion: string;
  range: string;
  optional: boolean;
  reason: 'unavailable' | 'held' | 'target';
  installed: string | null;
  detail: string | null;
} | {
  type: 'held';
  id: string;
  version: string;
} | {
  type: 'unavailable';
  id: string;
  version: string | null;
});
interface PluginUpdate {
  id: string;
  installed: string;
  available: string;
  channel: string;
  channelVersion: string | null;
  repo: string;
  size: number;
  includes: {
    id: string;
    version: string;
    replaces: string | null;
    size: number;
  }[];
  warnings: ResolveIssue[];
  blocker: ResolveIssue | null;
}
declare function listRepoPlugins(url: string): Promise<RepoPluginListing[]>;
interface PlanTarget {
  repo?: string;
  channel?: string;
  compatible?: boolean;
  version?: string;
}
interface PlanOptions {
  targets?: Record<string, PlanTarget>;
  repos?: string[];
  skipMissingOptionals?: boolean;
}
declare function planInstall(id: string, options?: PlanOptions): Promise<InstallPlan>;
declare function setPluginHeld(id: string, held: boolean): Promise<PluginSource>;
declare function installFromRepo(plan: InstallPlan): Promise<{
  installed: string[];
  pending: string[];
  skipped: string[];
}>;
declare function listUpdates(): Promise<PluginUpdate[]>;
declare function breakingIssuesOf(update: PluginUpdate, selected: ReadonlySet<string>): ResolveIssue[];
declare function selectSafeUpdates(updates: PluginUpdate[]): Set<string>;
declare function updatePlugins(ids: Iterable<string>): Promise<{
  installed: string[];
  pending: string[];
  errors: {
    id: string;
    error: unknown;
  }[];
}>;
declare function updateAllPlugins(): Promise<{
  installed: string[];
  pending: string[];
  errors: {
    id: string;
    error: unknown;
  }[];
}>;
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.plugins.repos.list': [[], Repo[]];
    'huecord.plugins.repos.set': [[config: RepoConfigEntry[]], null];
    'huecord.plugins.repos.refresh': [[url: string], Repo];
    'huecord.plugins.repos.listPlugins': [[url: string], RepoPluginListing[]];
    'huecord.plugins.listUpdates': [[], PluginUpdate[]];
    'huecord.plugins.planInstall': [[id: string, options: PlanOptions | null], InstallPlan];
    'huecord.plugins.install': [[plan: InstallPlan], {
      installed: string[];
      pending: string[];
      skipped: string[];
    }];
    'huecord.plugins.setHeld': [[id: string, held: boolean], PluginSource];
  }
}
//#endregion
export { repositories_d_exports as C, updateAllPlugins as D, setRepos as E, updatePlugins as O, repoEvents as S, setPluginHeld as T, listUpdates as _, PlanTarget as a, refreshRepo as b, RepoConfigEntry as c, ResolveIssue as d, VersionCandidate as f, listRepos as g, listRepoPlugins as h, PlanOptions as i, RepoPluginListing as l, installFromRepo as m, InstallPlan as n, PluginUpdate as o, breakingIssuesOf as p, InstallPlanAction as r, Repo as s, DownloadProgressEvent as t, RepoStateEvent as u, planInstall as v, selectSafeUpdates as w, registerRepositoryEvents as x, refreshAllRepos as y };