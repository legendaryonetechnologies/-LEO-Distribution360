import { create } from 'zustand';
import { createSeedData } from '../data/seed';
import {
  CURRENT_SCHEMA_VERSION,
  ROLE_PERMISSIONS,
  deriveInvoiceStatus,
  generateNextRefCode,
  getLotAvailablePieces,
  getRetailerCreditSummary,
  roundINR,
  validateBackupIntegrity,
} from '../lib/rules';
import {
  ActivityEvent,
  AppNotification,
  BusinessSettings,
  ClaimRecord,
  DispatchLineItem,
  DispatchRecord,
  DistributionDataState,
  Invoice,
  OrderStage,
  PaymentCollection,
  PaymentMethod,
  Product,
  ProductLot,
  Retailer,
  ReturnLineItem,
  RoleId,
  Route,
  SalesOrder,
  TradeScheme,
} from '../types/domain';

const STORAGE_KEY = 'leo_distribution360_state_v1';
const UI_PREFS_KEY = 'leo_distribution360_ui_v1';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface UiPrefs {
  theme: 'light' | 'dark';
  activeRole: RoleId;
  sidebarCollapsed: boolean;
}

function loadPersistedData(): DistributionDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === CURRENT_SCHEMA_VERSION && Array.isArray(parsed.products)) {
        return parsed as DistributionDataState;
      }
    }
  } catch {
    // Fallback to seed on corrupt storage
  }
  const seed = createSeedData();
  savePersistedData(seed);
  return seed;
}

function savePersistedData(data: DistributionDataState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, lastSavedAt: new Date().toISOString() }));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function loadUiPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<UiPrefs>;
      return {
        theme: p.theme === 'dark' ? 'dark' : 'light',
        activeRole: p.activeRole && ROLE_PERMISSIONS[p.activeRole] ? p.activeRole : 'owner',
        sidebarCollapsed: Boolean(p.sidebarCollapsed),
      };
    }
  } catch {
    // ignore
  }
  return { theme: 'light', activeRole: 'owner', sidebarCollapsed: false };
}

function saveUiPrefs(prefs: UiPrefs): void {
  try {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface DistributionStore {
  data: DistributionDataState;
  theme: 'light' | 'dark';
  activeRole: RoleId;
  sidebarCollapsed: boolean;
  toasts: ToastItem[];
  globalSearchOpen: boolean;

  // UI Actions
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setActiveRole: (role: RoleId) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearchOpen: (open: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Module 01: Catalogue & Lots
  saveProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'revision' | 'refCode'> & { id?: string; refCode?: string }) => { ok: boolean; id?: string; error?: string };
  archiveProduct: (id: string, restore?: boolean) => void;
  addLot: (lot: Omit<ProductLot, 'id' | 'reservedPieces' | 'dispatchedPieces' | 'heldPieces' | 'returnedSaleablePieces' | 'damagedPieces'>) => { ok: boolean; error?: string };
  adjustLotStock: (lotId: string, deltaHeld: number, deltaDamaged: number, note: string) => { ok: boolean; error?: string };

  // Module 02: Routes & Retailers
  saveRoute: (route: Omit<Route, 'id' | 'updatedAt'> & { id?: string }) => { ok: boolean; id?: string; error?: string };
  saveRetailer: (retailer: Omit<Retailer, 'id' | 'createdAt' | 'updatedAt' | 'refCode'> & { id?: string; refCode?: string }) => { ok: boolean; id?: string; error?: string };
  toggleRetailerCreditHold: (retailerId: string, hold: boolean, note?: string) => void;
  archiveRetailer: (id: string, restore?: boolean) => void;

  // Module 03: Trade Schemes
  saveScheme: (scheme: Omit<TradeScheme, 'id' | 'createdAt' | 'updatedAt' | 'refCode' | 'redemptionsUsed'> & { id?: string; refCode?: string }) => { ok: boolean; id?: string; error?: string };
  archiveScheme: (id: string, restore?: boolean) => void;

  // Module 04: Field Order Desk
  createOrder: (payload: Omit<SalesOrder, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'revision' | 'linkedDispatchIds' | 'linkedInvoiceId' | 'creditStatus' | 'creditSnapshotExposure' | 'creditSnapshotLimit'> & { submitImmediately?: boolean }) => { ok: boolean; order?: SalesOrder; error?: string };
  transitionOrderStage: (orderId: string, nextStage: OrderStage, note?: string, overrideCredit?: boolean) => { ok: boolean; error?: string };

  // Module 05: Warehouse & Delivery
  allocateAndCreateDispatch: (params: {
    orderId: string;
    vehicleLabel: string;
    driverName: string;
    expectedDeliveryDate: string;
    allocations: Array<{ orderLineId: string; productId: string; lotId: string; pieces: number }>;
    notes?: string;
  }) => { ok: boolean; dispatch?: DispatchRecord; error?: string };
  dispatchManifest: (dispatchId: string) => { ok: boolean; invoice?: Invoice; error?: string };
  confirmDelivery: (params: {
    dispatchId: string;
    deliveryConfirmation: string;
    deliveredQuantities: Array<{ lineId: string; deliveredPieces: number }>;
    returns: Array<{ productId: string; lotId: string; quantityPieces: number; condition: 'Saleable' | 'Damaged'; reason: string }>;
  }) => { ok: boolean; error?: string };

  // Module 06: Collections & Claims
  recordPayment: (params: {
    invoiceId: string;
    amount: number;
    receivedDate: string;
    method: PaymentMethod;
    referenceNote: string;
  }) => { ok: boolean; payment?: PaymentCollection; error?: string };
  reversePayment: (paymentId: string, reason: string) => { ok: boolean; error?: string };
  createClaim: (payload: Omit<ClaimRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'status'>) => { ok: boolean; claim?: ClaimRecord; error?: string };
  reviewClaim: (claimId: string, decision: 'Approved' | 'Rejected' | 'Credit Note Posted', resolution: string) => { ok: boolean; error?: string };

  // Settings & Data Management
  updateSettings: (partial: Partial<BusinessSettings>) => void;
  importBackupJSON: (raw: unknown) => { ok: boolean; errors: string[] };
  resetDemoData: () => void;
}

const initialPrefs = loadUiPrefs();

export const useDistributionStore = create<DistributionStore>((set, get) => {
  const commit = (
    updater: (prev: DistributionDataState) => DistributionDataState,
    activity?: Omit<ActivityEvent, 'id' | 'timestamp' | 'actorRole' | 'actorName'>,
    notification?: Omit<AppNotification, 'id' | 'timestamp' | 'read'>
  ) => {
    const state = get();
    const roleMeta = ROLE_PERMISSIONS[state.activeRole];
    const next = updater(state.data);

    const newActivity: ActivityEvent | null = activity
      ? {
          id: uid('act'),
          timestamp: nowIso(),
          actorRole: state.activeRole,
          actorName: roleMeta.label,
          ...activity,
        }
      : null;

    const newNotif: AppNotification | null = notification
      ? {
          id: uid('ntf'),
          timestamp: nowIso(),
          read: false,
          ...notification,
        }
      : null;

    const finalData: DistributionDataState = {
      ...next,
      activities: newActivity ? [newActivity, ...next.activities].slice(0, 200) : next.activities,
      notifications: newNotif ? [newNotif, ...next.notifications].slice(0, 40) : next.notifications,
      lastSavedAt: nowIso(),
    };
    savePersistedData(finalData);
    set({ data: finalData });
  };

  return {
    data: loadPersistedData(),
    theme: initialPrefs.theme,
    activeRole: initialPrefs.activeRole,
    sidebarCollapsed: initialPrefs.sidebarCollapsed,
    toasts: [],
    globalSearchOpen: false,

    setTheme: (theme) => {
      saveUiPrefs({ theme, activeRole: get().activeRole, sidebarCollapsed: get().sidebarCollapsed });
      set({ theme });
    },
    toggleTheme: () => {
      const next = get().theme === 'light' ? 'dark' : 'light';
      get().setTheme(next);
    },
    setActiveRole: (activeRole) => {
      saveUiPrefs({ theme: get().theme, activeRole, sidebarCollapsed: get().sidebarCollapsed });
      set({ activeRole });
      get().addToast({
        title: `Switched role to ${ROLE_PERMISSIONS[activeRole].label}`,
        message: 'Simulated frontend permissions updated.',
        type: 'info',
      });
    },
    setSidebarCollapsed: (sidebarCollapsed) => {
      saveUiPrefs({ theme: get().theme, activeRole: get().activeRole, sidebarCollapsed });
      set({ sidebarCollapsed });
    },
    setGlobalSearchOpen: (globalSearchOpen) => set({ globalSearchOpen }),
    addToast: (toast) => {
      const id = uid('tst');
      set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
      setTimeout(() => get().dismissToast(id), 4000);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    markNotificationRead: (id) =>
      commit((d) => ({ ...d, notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
    markAllNotificationsRead: () =>
      commit((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) })),

    saveProduct: (input) => {
      const { data } = get();
      const normalizedSku = input.sku.trim().toUpperCase();
      const duplicate = data.products.find((p) => p.sku.toUpperCase() === normalizedSku && p.id !== input.id);
      if (duplicate) return { ok: false, error: `SKU "${normalizedSku}" already exists.` };
      if (input.caseConversion < 1) return { ok: false, error: 'Case conversion must be at least 1.' };
      if (input.mrp < 0 || input.distributorPrice < 0 || input.retailerPrice < 0) {
        return { ok: false, error: 'Prices must be non-negative.' };
      }

      if (input.id) {
        commit(
          (d) => ({
            ...d,
            products: d.products.map((p) =>
              p.id === input.id
                ? { ...p, ...input, sku: normalizedSku, updatedAt: nowIso(), revision: p.revision + 1 }
                : p
            ),
          }),
          { module: 'Catalogue', entityType: 'Product', entityId: input.id, entityRef: input.refCode, action: 'Updated SKU', summary: `Updated product ${input.name} (${normalizedSku}).`, severity: 'info' }
        );
        return { ok: true, id: input.id };
      }

      const id = uid('prd');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.sku, data.products.map((p) => p.refCode));
      const newProd: Product = {
        ...input,
        id,
        refCode,
        sku: normalizedSku,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        revision: 1,
      };
      commit(
        (d) => ({ ...d, products: [newProd, ...d.products] }),
        { module: 'Catalogue', entityType: 'Product', entityId: id, entityRef: refCode, action: 'Created SKU', summary: `Added product ${newProd.name} (${normalizedSku}).`, severity: 'success' }
      );
      return { ok: true, id };
    },

    archiveProduct: (id, restore = false) => {
      const p = get().data.products.find((x) => x.id === id);
      if (!p) return;
      commit(
        (d) => ({
          ...d,
          products: d.products.map((x) =>
            x.id === id ? { ...x, status: restore ? 'Active' : 'Archived', updatedAt: nowIso() } : x
          ),
        }),
        { module: 'Catalogue', entityType: 'Product', entityId: id, entityRef: p.refCode, action: restore ? 'Restored' : 'Archived', summary: `${restore ? 'Restored' : 'Archived'} SKU ${p.sku}.`, severity: 'info' }
      );
    },

    addLot: (lotInput) => {
      const { data } = get();
      if (lotInput.recordedPieces <= 0) return { ok: false, error: 'Opening lot quantity must be greater than zero.' };
      if (lotInput.expiryDate <= lotInput.mfgDate) return { ok: false, error: 'Expiry date must be after manufacturing date.' };
      const dup = data.lots.find((l) => l.lotNumber.toLowerCase() === lotInput.lotNumber.trim().toLowerCase());
      if (dup) return { ok: false, error: `Lot number "${lotInput.lotNumber}" already exists.` };
      const newLot: ProductLot = {
        ...lotInput,
        id: uid('lot'),
        reservedPieces: 0,
        dispatchedPieces: 0,
        heldPieces: 0,
        returnedSaleablePieces: 0,
        damagedPieces: 0,
      };
      commit(
        (d) => ({ ...d, lots: [newLot, ...d.lots] }),
        { module: 'Warehouse', entityType: 'ProductLot', entityId: newLot.id, entityRef: newLot.lotNumber, action: 'Lot Received', summary: `Received batch ${newLot.lotNumber} (${newLot.recordedPieces} pcs) into bin ${newLot.warehouseBin}.`, severity: 'success' }
      );
      return { ok: true };
    },

    adjustLotStock: (lotId, deltaHeld, deltaDamaged, note) => {
      const lot = get().data.lots.find((l) => l.id === lotId);
      if (!lot) return { ok: false, error: 'Lot not found.' };
      const avail = getLotAvailablePieces(lot);
      if (deltaHeld + deltaDamaged > avail) {
        return { ok: false, error: `Adjustment exceeds available stock (${avail} pcs).` };
      }
      if (lot.heldPieces + deltaHeld < 0 || lot.damagedPieces + deltaDamaged < 0) {
        return { ok: false, error: 'Held or damaged quantity cannot be negative.' };
      }
      commit(
        (d) => ({
          ...d,
          lots: d.lots.map((l) =>
            l.id === lotId ? { ...l, heldPieces: l.heldPieces + deltaHeld, damagedPieces: l.damagedPieces + deltaDamaged } : l
          ),
        }),
        { module: 'Warehouse', entityType: 'ProductLot', entityId: lotId, entityRef: lot.lotNumber, action: 'Stock Adjusted', summary: `Adjusted lot ${lot.lotNumber}: held ${deltaHeld >= 0 ? '+' : ''}${deltaHeld}, damaged ${deltaDamaged >= 0 ? '+' : ''}${deltaDamaged}. ${note}`, severity: 'warning' }
      );
      return { ok: true };
    },

    saveRoute: (input) => {
      const { data } = get();
      const dup = data.routes.find((r) => r.code.toUpperCase() === input.code.trim().toUpperCase() && r.id !== input.id);
      if (dup) return { ok: false, error: `Route code "${input.code}" already exists.` };
      if (input.id) {
        commit(
          (d) => ({
            ...d,
            routes: d.routes.map((r) => (r.id === input.id ? { ...r, ...input, updatedAt: nowIso() } : r)),
          }),
          { module: 'Retailers', entityType: 'Route', entityId: input.id, entityRef: input.code, action: 'Updated Route', summary: `Updated route ${input.name}.`, severity: 'info' }
        );
        return { ok: true, id: input.id };
      }
      const id = uid('rt');
      const newRoute: Route = { ...input, id, updatedAt: nowIso() };
      commit(
        (d) => ({ ...d, routes: [...d.routes, newRoute] }),
        { module: 'Retailers', entityType: 'Route', entityId: id, entityRef: newRoute.code, action: 'Created Route', summary: `Added route ${newRoute.name} (${newRoute.territory}).`, severity: 'success' }
      );
      return { ok: true, id };
    },

    saveRetailer: (input) => {
      const { data } = get();
      if (input.creditLimit < 0) return { ok: false, error: 'Credit limit cannot be negative.' };
      if (!data.routes.some((r) => r.id === input.routeId)) return { ok: false, error: 'Please select a valid route.' };
      if (input.id) {
        commit(
          (d) => ({
            ...d,
            retailers: d.retailers.map((r) => (r.id === input.id ? { ...r, ...input, updatedAt: nowIso() } : r)),
          }),
          { module: 'Retailers', entityType: 'Retailer', entityId: input.id, entityRef: input.refCode, action: 'Updated Retailer', summary: `Updated retailer ${input.name}.`, severity: 'info' }
        );
        return { ok: true, id: input.id };
      }
      const id = uid('ret');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.retailer, data.retailers.map((r) => r.refCode));
      const newRet: Retailer = { ...input, id, refCode, createdAt: nowIso(), updatedAt: nowIso() };
      commit(
        (d) => ({ ...d, retailers: [newRet, ...d.retailers] }),
        { module: 'Retailers', entityType: 'Retailer', entityId: id, entityRef: refCode, action: 'Created Retailer', summary: `Registered ${newRet.name} on route ${data.routes.find((r) => r.id === newRet.routeId)?.code}.`, severity: 'success' }
      );
      return { ok: true, id };
    },

    toggleRetailerCreditHold: (retailerId, hold, note) => {
      const ret = get().data.retailers.find((r) => r.id === retailerId);
      if (!ret) return;
      commit(
        (d) => ({
          ...d,
          retailers: d.retailers.map((r) =>
            r.id === retailerId
              ? { ...r, status: hold ? 'Credit Hold' : 'Active', notes: note ?? r.notes, updatedAt: nowIso() }
              : r
          ),
        }),
        { module: 'Retailers', entityType: 'Retailer', entityId: retailerId, entityRef: ret.refCode, action: hold ? 'Credit Hold Set' : 'Credit Hold Released', summary: `${hold ? 'Placed' : 'Released'} credit hold for ${ret.name}.`, severity: hold ? 'warning' : 'success' }
      );
    },

    archiveRetailer: (id, restore = false) => {
      const ret = get().data.retailers.find((r) => r.id === id);
      if (!ret) return;
      commit(
        (d) => ({
          ...d,
          retailers: d.retailers.map((r) =>
            r.id === id ? { ...r, status: restore ? 'Active' : 'Archived', active: restore, updatedAt: nowIso() } : r
          ),
        }),
        { module: 'Retailers', entityType: 'Retailer', entityId: id, entityRef: ret.refCode, action: restore ? 'Restored' : 'Archived', summary: `${restore ? 'Restored' : 'Archived'} retailer ${ret.name}.`, severity: 'info' }
      );
    },

    saveScheme: (input) => {
      const { data } = get();
      if (input.endDate < input.startDate) return { ok: false, error: 'End date cannot precede start date.' };
      if (input.minQtyPieces < 1) return { ok: false, error: 'Minimum quantity must be at least 1.' };
      if (input.id) {
        commit(
          (d) => ({
            ...d,
            schemes: d.schemes.map((s) => (s.id === input.id ? { ...s, ...input, updatedAt: nowIso() } : s)),
          }),
          { module: 'Schemes', entityType: 'TradeScheme', entityId: input.id, entityRef: input.refCode, action: 'Updated Scheme', summary: `Updated trade scheme ${input.name}.`, severity: 'info' }
        );
        return { ok: true, id: input.id };
      }
      const id = uid('sch');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.scheme, data.schemes.map((s) => s.refCode));
      const newScheme: TradeScheme = { ...input, id, refCode, redemptionsUsed: 0, createdAt: nowIso(), updatedAt: nowIso() };
      commit(
        (d) => ({ ...d, schemes: [newScheme, ...d.schemes] }),
        { module: 'Schemes', entityType: 'TradeScheme', entityId: id, entityRef: refCode, action: 'Created Scheme', summary: `Created trade scheme ${newScheme.name} (${refCode}).`, severity: 'success' }
      );
      return { ok: true, id };
    },

    archiveScheme: (id, restore = false) => {
      const sch = get().data.schemes.find((s) => s.id === id);
      if (!sch) return;
      commit(
        (d) => ({
          ...d,
          schemes: d.schemes.map((s) =>
            s.id === id ? { ...s, status: restore ? 'Active' : 'Archived', updatedAt: nowIso() } : s
          ),
        }),
        { module: 'Schemes', entityType: 'TradeScheme', entityId: id, entityRef: sch.refCode, action: restore ? 'Restored' : 'Archived', summary: `${restore ? 'Restored' : 'Archived'} scheme ${sch.refCode}.`, severity: 'info' }
      );
    },

    createOrder: (payload) => {
      const { data } = get();
      const retailer = data.retailers.find((r) => r.id === payload.retailerId);
      if (!retailer) return { ok: false, error: 'Selected retailer not found.' };
      if (payload.items.length === 0) return { ok: false, error: 'Add at least one SKU line item to the order.' };

      const creditSummary = getRetailerCreditSummary(
        retailer,
        data.invoices,
        data.orders,
        data.settings.creditWarningThresholdPct,
        payload.grandTotal
      );

      let stage: OrderStage = payload.submitImmediately ? 'Pending Approval' : 'Draft';
      if (payload.submitImmediately && creditSummary.status === 'Blocked') {
        stage = data.settings.allowBackorderHold ? 'Backorder Hold' : 'Pending Approval';
      }

      const id = uid('ord');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.order, data.orders.map((o) => o.refCode));
      const newOrder: SalesOrder = {
        ...payload,
        id,
        refCode,
        stage,
        creditStatus: creditSummary.status,
        creditSnapshotExposure: creditSummary.totalExposure,
        creditSnapshotLimit: creditSummary.creditLimit,
        linkedDispatchIds: [],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        revision: 1,
      };

      const usedSchemeIds = new Set(payload.items.map((i) => i.appliedSchemeId).filter(Boolean) as string[]);

      commit(
        (d) => ({
          ...d,
          orders: [newOrder, ...d.orders],
          schemes: d.schemes.map((s) =>
            usedSchemeIds.has(s.id) ? { ...s, redemptionsUsed: s.redemptionsUsed + 1, updatedAt: nowIso() } : s
          ),
        }),
        {
          module: 'Orders',
          entityType: 'SalesOrder',
          entityId: id,
          entityRef: refCode,
          action: stage === 'Backorder Hold' ? 'Placed on Hold' : `Order ${stage}`,
          summary: `Order ${refCode} for ${retailer.name} (${roundINR(newOrder.grandTotal).toFixed(2)} INR) — ${stage}.`,
          severity: stage === 'Backorder Hold' ? 'warning' : 'success',
        },
        stage === 'Backorder Hold'
          ? { title: `Credit Hold: ${refCode}`, message: `${retailer.name} exceeded credit limit or is on hold.`, link: `/orders/${id}`, type: 'credit' }
          : stage === 'Pending Approval'
          ? { title: `Approval Needed: ${refCode}`, message: `New order from ${retailer.name} awaiting review.`, link: `/orders/${id}`, type: 'approval' }
          : undefined
      );
      return { ok: true, order: newOrder };
    },

    transitionOrderStage: (orderId, nextStage, note, overrideCredit = false) => {
      const { data, activeRole } = get();
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      const perms = ROLE_PERMISSIONS[activeRole];

      if (['Approved', 'Backorder Hold'].includes(nextStage) && !perms.canApproveOrders) {
        return { ok: false, error: `Role "${perms.label}" cannot approve or hold orders.` };
      }
      if (nextStage === 'Approved' && order.creditStatus === 'Blocked' && !overrideCredit) {
        return { ok: false, error: 'Order is Credit Blocked. Tick credit override with approval note to proceed.' };
      }
      if (['Dispatched', 'Delivered'].includes(order.stage) && nextStage === 'Cancelled') {
        return { ok: false, error: 'Dispatched/delivered orders cannot be cancelled directly; use Reversed or log returns.' };
      }

      // If cancelling or reversing an Allocated order, release reserved stock atomically
      const shouldReleaseReservations = ['Cancelled', 'Reversed'].includes(nextStage) && order.stage === 'Allocated';

      commit(
        (d) => ({
          ...d,
          orders: d.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  stage: nextStage,
                  creditStatus: overrideCredit && nextStage === 'Approved' ? 'Override Approved' : o.creditStatus,
                  approvalNotes: note ?? o.approvalNotes,
                  approvedBy: nextStage === 'Approved' ? perms.label : o.approvedBy,
                  approvedAt: nextStage === 'Approved' ? nowIso() : o.approvedAt,
                  revision: o.revision + 1,
                  updatedAt: nowIso(),
                }
              : o
          ),
          lots: shouldReleaseReservations
            ? d.lots.map((lot) => {
                const dspList = d.dispatches.filter((dp) => dp.orderId === orderId && dp.stage === 'Picking');
                let rel = 0;
                for (const dp of dspList) {
                  for (const line of dp.items) {
                    if (line.lotId === lot.id) rel += line.pickedPieces;
                  }
                }
                return rel > 0 ? { ...lot, reservedPieces: Math.max(0, lot.reservedPieces - rel) } : lot;
              })
            : d.lots,
          dispatches: shouldReleaseReservations
            ? d.dispatches.map((dp) =>
                dp.orderId === orderId && dp.stage === 'Picking'
                  ? { ...dp, stage: 'Cancelled', updatedAt: nowIso() }
                  : dp
              )
            : d.dispatches,
        }),
        {
          module: 'Orders',
          entityType: 'SalesOrder',
          entityId: orderId,
          entityRef: order.refCode,
          action: `Stage → ${nextStage}`,
          summary: `Order ${order.refCode} moved from ${order.stage} to ${nextStage}.${note ? ` Note: ${note}` : ''}`,
          severity: nextStage === 'Cancelled' || nextStage === 'Reversed' ? 'warning' : 'success',
        }
      );
      return { ok: true };
    },

    allocateAndCreateDispatch: ({ orderId, vehicleLabel, driverName, expectedDeliveryDate, allocations, notes }) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canAllocateDispatch) {
        return { ok: false, error: 'Current role cannot allocate warehouse stock.' };
      }
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (!['Approved', 'Allocated'].includes(order.stage)) {
        return { ok: false, error: `Only Approved orders can be allocated (current: ${order.stage}).` };
      }
      if (allocations.length === 0) return { ok: false, error: 'Select at least one lot allocation.' };

      // Check lot availability strictly (no double movement / negative stock)
      const lotDeductions = new Map<string, number>();
      for (const a of allocations) {
        if (a.pieces <= 0) return { ok: false, error: 'Allocated pieces must be positive.' };
        const lot = data.lots.find((l) => l.id === a.lotId);
        if (!lot) return { ok: false, error: 'Selected lot not found.' };
        const nextTotal = (lotDeductions.get(a.lotId) || 0) + a.pieces;
        const avail = getLotAvailablePieces(lot);
        if (nextTotal > avail) {
          return { ok: false, error: `Lot ${lot.lotNumber} only has ${avail} available pcs (requested ${nextTotal}).` };
        }
        lotDeductions.set(a.lotId, nextTotal);
      }

      const id = uid('dsp');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.dispatch, data.dispatches.map((d) => d.refCode));
      const route = data.routes.find((r) => r.id === order.routeId);
      const manifestNo = `MAN-${(route?.code || 'GEN').replace('RT-', '')}-${refCode.slice(-3)}`;

      const dispatchLines: DispatchLineItem[] = allocations.map((a) => {
        const lot = data.lots.find((l) => l.id === a.lotId)!;
        return {
          id: uid('dl'),
          orderLineId: a.orderLineId,
          productId: a.productId,
          lotId: a.lotId,
          lotNumber: lot.lotNumber,
          pickedPieces: a.pieces,
          shippedPieces: 0,
          deliveredPieces: 0,
          shortagePieces: 0,
        };
      });

      const newDispatch: DispatchRecord = {
        id,
        refCode,
        routeManifestNo: manifestNo,
        orderId,
        retailerId: order.retailerId,
        routeId: order.routeId,
        pickingListCode: `PKL-${refCode.slice(-3)}`,
        vehicleLabel,
        driverName,
        dispatchDate: todayStr(),
        expectedDeliveryDate,
        items: dispatchLines,
        returns: [],
        totalShippedPieces: 0,
        totalDeliveredPieces: 0,
        stage: 'Picking',
        notes,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };

      commit(
        (d) => ({
          ...d,
          lots: d.lots.map((l) => {
            const qty = lotDeductions.get(l.id) || 0;
            return qty > 0 ? { ...l, reservedPieces: l.reservedPieces + qty } : l;
          }),
          dispatches: [newDispatch, ...d.dispatches],
          orders: d.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  stage: 'Allocated',
                  linkedDispatchIds: [...o.linkedDispatchIds, id],
                  items: o.items.map((item) => {
                    const matched = allocations.filter((a) => a.orderLineId === item.id);
                    if (matched.length === 0) return item;
                    return {
                      ...item,
                      allocatedLotIds: Array.from(new Set([...item.allocatedLotIds, ...matched.map((m) => m.lotId)])),
                    };
                  }),
                  updatedAt: nowIso(),
                }
              : o
          ),
        }),
        {
          module: 'Warehouse',
          entityType: 'Dispatch',
          entityId: id,
          entityRef: refCode,
          action: 'Stock Reserved',
          summary: `Reserved lots & created picking list ${newDispatch.pickingListCode} for ${order.refCode}.`,
          severity: 'success',
        }
      );

      return { ok: true, dispatch: newDispatch };
    },

    dispatchManifest: (dispatchId) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canAllocateDispatch) {
        return { ok: false, error: 'Current role cannot dispatch shipments.' };
      }
      const dsp = data.dispatches.find((d) => d.id === dispatchId);
      if (!dsp) return { ok: false, error: 'Dispatch record not found.' };
      if (dsp.stage !== 'Picking' && dsp.stage !== 'Ready') {
        return { ok: false, error: `Already in stage ${dsp.stage}. Prevented duplicate stock movement.` };
      }
      const order = data.orders.find((o) => o.id === dsp.orderId);
      const retailer = data.retailers.find((r) => r.id === dsp.retailerId);
      if (!order || !retailer) return { ok: false, error: 'Linked order or retailer missing.' };

      const moveByLot = new Map<string, number>();
      let totalShipped = 0;
      for (const line of dsp.items) {
        moveByLot.set(line.lotId, (moveByLot.get(line.lotId) || 0) + line.pickedPieces);
        totalShipped += line.pickedPieces;
      }

      // Create Invoice atomically if not already created for this order
      let newInvoice: Invoice | undefined;
      if (!order.linkedInvoiceId) {
        const invId = uid('inv');
        const invRef = generateNextRefCode(data.settings.numberingPrefixes.invoice, data.invoices.map((i) => i.refCode));
        const invDate = todayStr();
        newInvoice = {
          id: invId,
          refCode: invRef,
          orderId: order.id,
          dispatchId: dsp.id,
          retailerId: retailer.id,
          routeId: order.routeId,
          invoiceDate: invDate,
          dueDate: addDays(invDate, retailer.paymentTermsDays || data.settings.defaultPaymentTermsDays),
          grossAmount: order.subtotal,
          discountAmount: order.discountTotal,
          taxAmount: order.taxTotal,
          netAmount: order.grandTotal,
          paidAmount: 0,
          creditNoteAmount: 0,
          outstandingAmount: order.grandTotal,
          status: 'Open',
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
      }

      commit(
        (d) => ({
          ...d,
          lots: d.lots.map((l) => {
            const qty = moveByLot.get(l.id) || 0;
            if (qty <= 0) return l;
            return {
              ...l,
              reservedPieces: Math.max(0, l.reservedPieces - qty),
              dispatchedPieces: l.dispatchedPieces + qty,
            };
          }),
          dispatches: d.dispatches.map((dp) =>
            dp.id === dispatchId
              ? {
                  ...dp,
                  stage: 'Dispatched',
                  dispatchDate: todayStr(),
                  totalShippedPieces: totalShipped,
                  items: dp.items.map((ln) => ({ ...ln, shippedPieces: ln.pickedPieces })),
                  updatedAt: nowIso(),
                }
              : dp
          ),
          orders: d.orders.map((o) =>
            o.id === order.id
              ? {
                  ...o,
                  stage: 'Dispatched',
                  linkedInvoiceId: newInvoice ? newInvoice.id : o.linkedInvoiceId,
                  items: o.items.map((oi) => {
                    const shipQty = dsp.items
                      .filter((dl) => dl.orderLineId === oi.id)
                      .reduce((s, x) => s + x.pickedPieces, 0);
                    return shipQty > 0 ? { ...oi, dispatchedPieces: oi.dispatchedPieces + shipQty } : oi;
                  }),
                  updatedAt: nowIso(),
                }
              : o
          ),
          invoices: newInvoice ? [newInvoice, ...d.invoices] : d.invoices,
        }),
        {
          module: 'Warehouse',
          entityType: 'Dispatch',
          entityId: dispatchId,
          entityRef: dsp.refCode,
          action: 'Dispatched',
          summary: `Dispatched ${dsp.routeManifestNo} (${totalShipped} pcs)${newInvoice ? ` & generated ${newInvoice.refCode}` : ''}.`,
          severity: 'success',
        }
      );

      return { ok: true, invoice: newInvoice };
    },

    confirmDelivery: ({ dispatchId, deliveryConfirmation, deliveredQuantities, returns }) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canRecordReturns) {
        return { ok: false, error: 'Current role cannot confirm deliveries or log returns.' };
      }
      const dsp = data.dispatches.find((d) => d.id === dispatchId);
      if (!dsp) return { ok: false, error: 'Dispatch not found.' };
      if (dsp.stage !== 'Dispatched' && dsp.stage !== 'Partially Delivered') {
        return { ok: false, error: `Cannot confirm delivery from stage ${dsp.stage}.` };
      }

      const deliveredMap = new Map(deliveredQuantities.map((x) => [x.lineId, x.deliveredPieces]));
      let totalDel = 0;
      let hasShortage = false;

      const updatedItems = dsp.items.map((line) => {
        const del = Math.max(0, Math.min(line.shippedPieces, deliveredMap.get(line.id) ?? line.shippedPieces));
        const shortage = line.shippedPieces - del;
        if (shortage > 0) hasShortage = true;
        totalDel += del;
        return { ...line, deliveredPieces: del, shortagePieces: shortage };
      });

      const returnLines: ReturnLineItem[] = returns
        .filter((r) => r.quantityPieces > 0)
        .map((r) => {
          const lot = data.lots.find((l) => l.id === r.lotId);
          const prd = data.products.find((p) => p.id === r.productId);
          return {
            id: uid('rtn'),
            productId: r.productId,
            lotId: r.lotId,
            lotNumber: lot?.lotNumber || 'LOT',
            quantityPieces: r.quantityPieces,
            condition: r.condition,
            reason: r.reason,
            creditValue: roundINR(r.quantityPieces * (prd?.retailerPrice || 0)),
          };
        });

      const nextStage = hasShortage || returnLines.length > 0 ? 'Partially Delivered' : 'Delivered';

      // Apply return stock movements atomically (saleable vs damaged)
      const saleableByLot = new Map<string, number>();
      const damagedByLot = new Map<string, number>();
      for (const rt of returnLines) {
        if (rt.condition === 'Saleable') {
          saleableByLot.set(rt.lotId, (saleableByLot.get(rt.lotId) || 0) + rt.quantityPieces);
        } else {
          damagedByLot.set(rt.lotId, (damagedByLot.get(rt.lotId) || 0) + rt.quantityPieces);
        }
      }

      commit(
        (d) => ({
          ...d,
          lots: d.lots.map((l) => {
            const sal = saleableByLot.get(l.id) || 0;
            const dmg = damagedByLot.get(l.id) || 0;
            if (sal === 0 && dmg === 0) return l;
            return {
              ...l,
              returnedSaleablePieces: l.returnedSaleablePieces + sal,
              damagedPieces: l.damagedPieces + dmg,
            };
          }),
          dispatches: d.dispatches.map((dp) =>
            dp.id === dispatchId
              ? {
                  ...dp,
                  stage: nextStage,
                  deliveredDate: todayStr(),
                  deliveryConfirmation,
                  items: updatedItems,
                  returns: [...dp.returns, ...returnLines],
                  totalDeliveredPieces: totalDel,
                  updatedAt: nowIso(),
                }
              : dp
          ),
          orders: d.orders.map((o) =>
            o.id === dsp.orderId ? { ...o, stage: 'Delivered', updatedAt: nowIso() } : o
          ),
        }),
        {
          module: 'Warehouse',
          entityType: 'Dispatch',
          entityId: dispatchId,
          entityRef: dsp.refCode,
          action: nextStage,
          summary: `Confirmed delivery for ${dsp.refCode} (${totalDel}/${dsp.totalShippedPieces} pcs). Returns logged: ${returnLines.length}.`,
          severity: returnLines.length > 0 ? 'warning' : 'success',
        }
      );

      return { ok: true };
    },

    recordPayment: ({ invoiceId, amount, receivedDate, method, referenceNote }) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canCollectPayments) {
        return { ok: false, error: 'Current role cannot record payment collections.' };
      }
      const inv = data.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'Reversed' || inv.status === 'Paid') {
        return { ok: false, error: `Invoice ${inv.refCode} is already ${inv.status}.` };
      }
      const cleanAmt = roundINR(amount);
      if (cleanAmt <= 0) return { ok: false, error: 'Payment amount must be positive.' };
      if (cleanAmt > inv.outstandingAmount + 0.01) {
        return { ok: false, error: `Amount exceeds outstanding balance (${inv.outstandingAmount.toFixed(2)}).` };
      }

      const id = uid('pay');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.payment, data.payments.map((p) => p.refCode));
      const payment: PaymentCollection = {
        id,
        refCode,
        retailerId: inv.retailerId,
        invoiceId: inv.id,
        routeId: inv.routeId,
        amount: cleanAmt,
        receivedDate,
        method,
        referenceNote: referenceNote || 'Manual demo entry',
        collectedBy: ROLE_PERMISSIONS[activeRole].label,
        isSimulated: true,
        createdAt: nowIso(),
      };

      const nextPaid = roundINR(inv.paidAmount + cleanAmt);
      const nextOut = Math.max(0, roundINR(inv.netAmount - nextPaid - inv.creditNoteAmount));
      const updatedInv: Invoice = {
        ...inv,
        paidAmount: nextPaid,
        outstandingAmount: nextOut,
        status: deriveInvoiceStatus({ ...inv, paidAmount: nextPaid, outstandingAmount: nextOut }),
        updatedAt: nowIso(),
      };

      commit(
        (d) => ({
          ...d,
          payments: [payment, ...d.payments],
          invoices: d.invoices.map((i) => (i.id === invoiceId ? updatedInv : i)),
        }),
        {
          module: 'Collections',
          entityType: 'Payment',
          entityId: id,
          entityRef: refCode,
          action: 'Payment Recorded',
          summary: `Recorded simulated ${method} payment ${refCode} (${cleanAmt.toFixed(2)} INR) against ${inv.refCode}.`,
          severity: 'success',
        }
      );

      return { ok: true, payment };
    },

    reversePayment: (paymentId, reason) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canApproveClaims) {
        return { ok: false, error: 'Current role cannot reverse posted payments.' };
      }
      const pay = data.payments.find((p) => p.id === paymentId);
      if (!pay || pay.isReversed) return { ok: false, error: 'Payment not found or already reversed.' };
      const inv = data.invoices.find((i) => i.id === pay.invoiceId);
      if (!inv) return { ok: false, error: 'Linked invoice not found.' };

      const nextPaid = Math.max(0, roundINR(inv.paidAmount - pay.amount));
      const nextOut = roundINR(inv.netAmount - nextPaid - inv.creditNoteAmount);

      commit(
        (d) => ({
          ...d,
          payments: d.payments.map((p) =>
            p.id === paymentId ? { ...p, isReversed: true, reversedReason: reason } : p
          ),
          invoices: d.invoices.map((i) =>
            i.id === inv.id
              ? {
                  ...i,
                  paidAmount: nextPaid,
                  outstandingAmount: nextOut,
                  status: deriveInvoiceStatus({ ...i, paidAmount: nextPaid, outstandingAmount: nextOut }),
                  updatedAt: nowIso(),
                }
              : i
          ),
        }),
        {
          module: 'Collections',
          entityType: 'Payment',
          entityId: paymentId,
          entityRef: pay.refCode,
          action: 'Payment Reversed',
          summary: `Reversed payment ${pay.refCode} (${pay.amount.toFixed(2)} INR). Reason: ${reason}`,
          severity: 'warning',
        }
      );
      return { ok: true };
    },

    createClaim: (payload) => {
      const { data } = get();
      if (payload.amount <= 0) return { ok: false, error: 'Claim amount must be positive.' };
      const id = uid('clm');
      const refCode = generateNextRefCode(data.settings.numberingPrefixes.claim, data.claims.map((c) => c.refCode));
      const newClaim: ClaimRecord = {
        ...payload,
        id,
        refCode,
        status: 'Submitted',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      commit(
        (d) => ({ ...d, claims: [newClaim, ...d.claims] }),
        {
          module: 'Collections',
          entityType: 'Claim',
          entityId: id,
          entityRef: refCode,
          action: 'Claim Submitted',
          summary: `Submitted ${newClaim.claimType} claim ${refCode} (${newClaim.amount.toFixed(2)} INR).`,
          severity: 'info',
        }
      );
      return { ok: true, claim: newClaim };
    },

    reviewClaim: (claimId, decision, resolution) => {
      const { data, activeRole } = get();
      if (!ROLE_PERMISSIONS[activeRole].canApproveClaims) {
        return { ok: false, error: 'Current role cannot approve or post claims.' };
      }
      const claim = data.claims.find((c) => c.id === claimId);
      if (!claim) return { ok: false, error: 'Claim not found.' };

      const creditNoteNo = decision === 'Credit Note Posted' ? `CN-${claim.refCode.slice(-4)}` : claim.creditNoteNo;

      commit(
        (d) => ({
          ...d,
          claims: d.claims.map((c) =>
            c.id === claimId
              ? {
                  ...c,
                  status: decision,
                  resolution,
                  creditNoteNo,
                  reviewedBy: ROLE_PERMISSIONS[activeRole].label,
                  reviewedAt: nowIso(),
                  updatedAt: nowIso(),
                }
              : c
          ),
          // If posting a credit note tied to an invoice, update invoice balance atomically
          invoices:
            decision === 'Credit Note Posted' && claim.invoiceId
              ? d.invoices.map((i) => {
                  if (i.id !== claim.invoiceId) return i;
                  const nextCn = roundINR(i.creditNoteAmount + claim.amount);
                  const nextOut = Math.max(0, roundINR(i.netAmount - i.paidAmount - nextCn));
                  return {
                    ...i,
                    creditNoteAmount: nextCn,
                    outstandingAmount: nextOut,
                    status: deriveInvoiceStatus({ ...i, creditNoteAmount: nextCn, outstandingAmount: nextOut }),
                    updatedAt: nowIso(),
                  };
                })
              : d.invoices,
        }),
        {
          module: 'Collections',
          entityType: 'Claim',
          entityId: claimId,
          entityRef: claim.refCode,
          action: decision,
          summary: `Claim ${claim.refCode} → ${decision}${creditNoteNo ? ` (${creditNoteNo})` : ''}.`,
          severity: decision === 'Rejected' ? 'warning' : 'success',
        }
      );
      return { ok: true };
    },

    updateSettings: (partial) => {
      commit(
        (d) => ({ ...d, settings: { ...d.settings, ...partial } }),
        { module: 'Settings', entityType: 'Settings', action: 'Updated', summary: 'Updated application configuration & business profile.', severity: 'info' }
      );
      get().addToast({ title: 'Settings saved', message: 'Changes persisted locally.', type: 'success' });
    },

    importBackupJSON: (raw) => {
      const check = validateBackupIntegrity(raw);
      if (!check.valid || !check.data) {
        return { ok: false, errors: check.errors };
      }
      savePersistedData(check.data);
      set({ data: check.data });
      get().addToast({ title: 'Backup restored', message: 'Validated JSON snapshot loaded cleanly.', type: 'success' });
      return { ok: true, errors: [] };
    },

    resetDemoData: () => {
      const fresh = createSeedData();
      savePersistedData(fresh);
      set({ data: fresh });
      get().addToast({ title: 'Demo data reset', message: 'Restored default Sri Murugan Consumer Agencies dataset.', type: 'info' });
    },
  };
});
