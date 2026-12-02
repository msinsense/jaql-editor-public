import { create } from 'zustand';
import { type DeepLink, isValidUrl } from '@/lib/deep-link';
import type { ReportJaqlDocument } from '@/lib/report-jaql';
import type { FiltersOrRelations } from '@/lib/to-report-jaql';
import type { AppMode, AppStep, ConnectionInfo, DashboardSummary } from '@/types/app';

interface AppStoreState {
  /** Online (signed in to Sisense, the default) or offline (JSON only). */
  mode: AppMode;
  step: AppStep;
  connection: ConnectionInfo | null;

  /** The dashboard the filters came from; null when they were pasted. */
  dashboard: DashboardSummary | null;

  /** The filters shown in the filters panel and written to the JAQL panel:
   * a list, or a tree when they have AND/OR relations. Seeded once per
   * dashboard (or paste). */
  filters: FiltersOrRelations;

  /** Whether `filters` has been seeded yet — so the user's edits aren't
   * overwritten when the dashboard model re-renders. */
  filtersSeeded: boolean;

  /** Guids of the filters marked primary in the output. CSDK has no notion
   * of it, so it's kept here and seeded from the saved JAQL. */
  primaryGuids: string[];

  /** The offline editor's filters, edited as plain JSON. */
  offlineDocument: ReportJaqlDocument | null;

  /** Values from a deep link that couldn't auto-connect (e.g. no token). */
  connectionPrefill: Partial<ConnectionInfo>;

  /** Dashboard id from a deep link, waiting for the dashboard list to load. */
  pendingDashboardId: string | null;

  /** Why a deep-linked dashboard couldn't be opened. */
  deepLinkError: string | null;

  applyDeepLink: (link: DeepLink) => void;
  resolveDeepLinkDashboard: (dashboard: DashboardSummary | null) => void;
  connect: (connection: ConnectionInfo) => void;
  disconnect: () => void;
  selectDashboard: (dashboard: DashboardSummary) => void;
  changeDashboard: () => void;
  openPaste: () => void;
  loadPastedFilters: (filters: FiltersOrRelations, primaryGuids: string[]) => void;
  seedFilters: (filters: FiltersOrRelations, primaryGuids: string[]) => void;
  setFilters: (filters: FiltersOrRelations) => void;
  applyEditedFilters: (filters: FiltersOrRelations, primaryGuids: string[]) => void;
  togglePrimary: (guid: string) => void;
  goOffline: () => void;
  goOnline: () => void;
  setOfflineDocument: (document: ReportJaqlDocument | null) => void;
}

const emptyFiltersState = {
  dashboard: null,
  filters: [] as FiltersOrRelations,
  filtersSeeded: false,
  primaryGuids: [] as string[],
  pendingDashboardId: null,
  deepLinkError: null,
};

export const useAppStore = create<AppStoreState>((set, get) => ({
  mode: 'online',
  step: 'connect',
  connection: null,
  offlineDocument: null,
  connectionPrefill: {},
  ...emptyFiltersState,

  applyDeepLink: ({ url, token, dashboardId }) => {
    const pendingDashboardId = dashboardId ?? null;
    const validUrl = url && isValidUrl(url) ? url : undefined;
    if (!validUrl || !token) {
      set({ connectionPrefill: { url, token }, pendingDashboardId });
      return;
    }
    set({ connection: { url: validUrl, token }, step: 'dashboard', pendingDashboardId });
  },

  resolveDeepLinkDashboard: (dashboard) => {
    const pending = get().pendingDashboardId;
    if (!pending) return;
    if (!dashboard) {
      set({
        pendingDashboardId: null,
        deepLinkError: `Dashboard "${pending}" wasn't found, or you don't have access to it.`,
      });
      return;
    }
    get().selectDashboard(dashboard);
  },

  connect: (connection) => set({ connection, mode: 'online', step: 'dashboard' }),

  disconnect: () => set({ connection: null, step: 'connect', ...emptyFiltersState }),

  selectDashboard: (dashboard) => set({ ...emptyFiltersState, dashboard, step: 'filters' }),

  changeDashboard: () => set({ ...emptyFiltersState, step: 'dashboard' }),

  openPaste: () => set({ ...emptyFiltersState, step: 'paste' }),

  loadPastedFilters: (filters, primaryGuids) =>
    set({ ...emptyFiltersState, filters, primaryGuids, filtersSeeded: true, step: 'filters' }),

  seedFilters: (filters, primaryGuids) => {
    if (get().filtersSeeded) return;
    set({ filters, primaryGuids, filtersSeeded: true });
  },

  setFilters: (filters) => set({ filters }),

  // Hand-edited JAQL replaces the filters but keeps the dashboard.
  applyEditedFilters: (filters, primaryGuids) =>
    set({ filters, primaryGuids, filtersSeeded: true }),

  togglePrimary: (guid) =>
    set((s) => ({
      primaryGuids: s.primaryGuids.includes(guid)
        ? s.primaryGuids.filter((g) => g !== guid)
        : [...s.primaryGuids, guid],
    })),

  goOffline: () => set({ mode: 'offline' }),

  goOnline: () => set({ mode: 'online' }),

  setOfflineDocument: (offlineDocument) => set({ offlineDocument }),
}));
