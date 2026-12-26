import { z } from 'zod';
import {
  CreditStatus,
  DistributionDataState,
  Invoice,
  InvoiceStatus,
  Product,
  ProductLot,
  Retailer,
  RoleId,
  RolePermissionSet,
  SalesOrder,
  TradeScheme,
} from '../types/domain';

export const CURRENT_SCHEMA_VERSION = '1.0.0';

export const ROLE_PERMISSIONS: Record<RoleId, RolePermissionSet> = {
  owner: {
    roleId: 'owner',
    label: 'Distributor Owner',
    description: 'Full demonstration access across routes, orders, stock, accounts, approvals and settings.',
    badgeColor: 'bg-royal-100 text-royal-800 dark:bg-royal-900/50 dark:text-royal-200',
    canManageCatalogue: true,
    canManageRetailers: true,
    canManageSchemes: true,
    canCreateOrders: true,
    canApproveOrders: true,
    canAllocateDispatch: true,
    canRecordReturns: true,
    canCollectPayments: true,
    canApproveClaims: true,
    canManageSettings: true,
    canExport: true,
    canArchive: true,
  },
  asm: {
    roleId: 'asm',
    label: 'Area Sales Manager',
    description: 'Manages routes, retailers, trade schemes, order approvals and credit overrides.',
    badgeColor: 'bg-citrus-100 text-citrus-800 dark:bg-citrus-900/50 dark:text-citrus-200',
    canManageCatalogue: false,
    canManageRetailers: true,
    canManageSchemes: true,
    canCreateOrders: true,
    canApproveOrders: true,
    canAllocateDispatch: false,
    canRecordReturns: false,
    canCollectPayments: true,
    canApproveClaims: true,
    canManageSettings: false,
    canExport: true,
    canArchive: true,
  },
  salesperson: {
    roleId: 'salesperson',
    label: 'Field Salesperson (Demo)',
    description: 'Visits assigned routes, captures field orders, previews schemes and logs payment visits.',
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
    canManageCatalogue: false,
    canManageRetailers: false,
    canManageSchemes: false,
    canCreateOrders: true,
    canApproveOrders: false,
    canAllocateDispatch: false,
    canRecordReturns: false,
    canCollectPayments: true,
    canApproveClaims: false,
    canManageSettings: false,
    canExport: false,
    canArchive: false,
  },
  warehouse: {
    roleId: 'warehouse',
    label: 'Warehouse Clerk',
    description: 'Allocates batch lots, picks/dispatches manifests, confirms deliveries and logs returns.',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    canManageCatalogue: true,
    canManageRetailers: false,
    canManageSchemes: false,
    canCreateOrders: false,
    canApproveOrders: false,
    canAllocateDispatch: true,
    canRecordReturns: true,
    canCollectPayments: false,
    canApproveClaims: false,
    canManageSettings: false,
    canExport: true,
    canArchive: false,
  },
  accounts: {
    roleId: 'accounts',
    label: 'Accounts User',
    description: 'Tracks retailer ledger, ageing, collections, settlements and claim credit notes.',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
    canManageCatalogue: false,
    canManageRetailers: false,
    canManageSchemes: false,
    canCreateOrders: false,
    canApproveOrders: true,
    canAllocateDispatch: false,
    canRecordReturns: false,
    canCollectPayments: true,
    canApproveClaims: true,
    canManageSettings: false,
    canExport: true,
    canArchive: false,
  },
};

export function roundINR(amount: number): number {
  return Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
}

export function formatINR(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return safe < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatINRCompact(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}${symbol}${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}${symbol}${(abs / 100000).toFixed(2)} L`;
  if (abs >= 1000) return `${sign}${symbol}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${symbol}${abs.toFixed(0)}`;
}

export function formatDateShort(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function toBasePieces(cases: number, loosePieces: number, caseConversion: number): number {
  const conv = Math.max(1, Math.floor(caseConversion || 1));
  return Math.max(0, Math.floor(cases || 0)) * conv + Math.max(0, Math.floor(loosePieces || 0));
}

export function splitCasesPieces(totalPieces: number, caseConversion: number): { cases: number; pieces: number } {
  const conv = Math.max(1, Math.floor(caseConversion || 1));
  const safe = Math.max(0, Math.floor(totalPieces || 0));
  return { cases: Math.floor(safe / conv), pieces: safe % conv };
}

export function formatCasesPieces(totalPieces: number, caseConversion: number): string {
  const { cases, pieces } = splitCasesPieces(totalPieces, caseConversion);
  if (cases === 0) return `${pieces} pcs`;
  if (pieces === 0) return `${cases} cs`;
  return `${cases} cs + ${pieces} pcs`;
}

export interface StockSummary {
  productId: string;
  recordedPieces: number;
  reservedPieces: number;
  dispatchedPieces: number;
  heldPieces: number;
  returnedSaleablePieces: number;
  damagedPieces: number;
  availablePieces: number;
  lotCount: number;
  nearExpiryLots: number;
  isLowStock: boolean;
}

export function getProductStockSummary(
  productId: string,
  lots: ProductLot[],
  reorderLevelPieces = 0
): StockSummary {
  const productLots = lots.filter((l) => l.productId === productId);
  let recordedPieces = 0;
  let reservedPieces = 0;
  let dispatchedPieces = 0;
  let heldPieces = 0;
  let returnedSaleablePieces = 0;
  let damagedPieces = 0;
  let nearExpiryLots = 0;

  for (const lot of productLots) {
    recordedPieces += lot.recordedPieces;
    reservedPieces += lot.reservedPieces;
    dispatchedPieces += lot.dispatchedPieces;
    heldPieces += lot.heldPieces;
    returnedSaleablePieces += lot.returnedSaleablePieces;
    damagedPieces += lot.damagedPieces;
    if (lot.status === 'Near Expiry') nearExpiryLots += 1;
  }

  const availablePieces = Math.max(
    0,
    recordedPieces + returnedSaleablePieces - reservedPieces - dispatchedPieces - heldPieces - damagedPieces
  );

  return {
    productId,
    recordedPieces,
    reservedPieces,
    dispatchedPieces,
    heldPieces,
    returnedSaleablePieces,
    damagedPieces,
    availablePieces,
    lotCount: productLots.length,
    nearExpiryLots,
    isLowStock: availablePieces <= reorderLevelPieces,
  };
}

export function getLotAvailablePieces(lot: ProductLot): number {
  return Math.max(
    0,
    lot.recordedPieces +
      lot.returnedSaleablePieces -
      lot.reservedPieces -
      lot.dispatchedPieces -
      lot.heldPieces -
      lot.damagedPieces
  );
}

export function getUnitPriceForChannel(product: Product, channel?: Retailer['channel']): number {
  if (channel && product.channelPriceOverrides?.[channel] != null) {
    return roundINR(product.channelPriceOverrides[channel]!);
  }
  return roundINR(product.retailerPrice);
}

export interface SchemeEvaluationResult {
  scheme: TradeScheme;
  eligible: boolean;
  reasons: string[];
  freePieces: number;
  discountAmount: number;
  effectiveValue: number;
}

export function evaluateTradeScheme(
  scheme: TradeScheme,
  params: {
    productId: string;
    retailerChannel: Retailer['channel'];
    quantityPieces: number;
    unitPrice: number;
    asOfDate?: string;
  }
): SchemeEvaluationResult {
  const reasons: string[] = [];
  const dateStr = params.asOfDate || new Date().toISOString().slice(0, 10);

  if (scheme.status !== 'Active') {
    reasons.push(`Scheme is ${scheme.status}`);
  }
  if (dateStr < scheme.startDate || dateStr > scheme.endDate) {
    reasons.push(`Valid ${formatDateShort(scheme.startDate)} – ${formatDateShort(scheme.endDate)}`);
  }
  if (scheme.eligibleSkuIds.length > 0 && !scheme.eligibleSkuIds.includes(params.productId)) {
    reasons.push('SKU not eligible');
  }
  if (scheme.eligibleChannels.length > 0 && !scheme.eligibleChannels.includes(params.retailerChannel)) {
    reasons.push(`Restricted to ${scheme.eligibleChannels.join(', ')}`);
  }
  if (params.quantityPieces < scheme.minQtyPieces) {
    reasons.push(`Requires min ${scheme.minQtyPieces} pcs (have ${params.quantityPieces})`);
  }
  if (scheme.maxRedemptions > 0 && scheme.redemptionsUsed >= scheme.maxRedemptions) {
    reasons.push('Redemption cap reached');
  }

  if (reasons.length > 0) {
    return { scheme, eligible: false, reasons, freePieces: 0, discountAmount: 0, effectiveValue: 0 };
  }

  const lineGross = roundINR(params.quantityPieces * params.unitPrice);
  let freePieces = 0;
  let discountAmount = 0;

  if (scheme.schemeType === 'Free Quantity' && scheme.minQtyPieces > 0) {
    const slabs = Math.floor(params.quantityPieces / scheme.minQtyPieces);
    freePieces = slabs * scheme.freeQtyPieces;
  } else if (scheme.schemeType === 'Percentage Discount') {
    discountAmount = roundINR((lineGross * scheme.discountPct) / 100);
  } else if (scheme.schemeType === 'Flat Amount') {
    discountAmount = Math.min(lineGross, roundINR(scheme.flatDiscountAmount));
  }

  const effectiveValue = roundINR(discountAmount + freePieces * params.unitPrice);
  return { scheme, eligible: true, reasons: [], freePieces, discountAmount, effectiveValue };
}

export function findBestScheme(
  schemes: TradeScheme[],
  params: {
    productId: string;
    retailerChannel: Retailer['channel'];
    quantityPieces: number;
    unitPrice: number;
    asOfDate?: string;
  }
): SchemeEvaluationResult | null {
  const evaluated = schemes
    .map((s) => evaluateTradeScheme(s, params))
    .filter((e) => e.eligible)
    .sort((a, b) => b.effectiveValue - a.effectiveValue);
  return evaluated[0] || null;
}

export function calculateLineAmounts(params: {
  totalPieces: number;
  unitPrice: number;
  taxPct: number;
  discountAmount: number;
}): { gross: number; taxableAmount: number; taxAmount: number; lineTotal: number } {
  const gross = roundINR(params.totalPieces * params.unitPrice);
  const discount = Math.min(gross, Math.max(0, roundINR(params.discountAmount)));
  const taxableAmount = roundINR(gross - discount);
  const taxAmount = roundINR((taxableAmount * Math.max(0, params.taxPct)) / 100);
  const lineTotal = roundINR(taxableAmount + taxAmount);
  return { gross, taxableAmount, taxAmount, lineTotal };
}

export interface RetailerCreditSummary {
  retailerId: string;
  creditLimit: number;
  openingBalance: number;
  openInvoiceAmount: number;
  pendingOrderAmount: number;
  totalExposure: number;
  availableCredit: number;
  utilizationPct: number;
  overdueAmount: number;
  status: CreditStatus;
}

export function getRetailerCreditSummary(
  retailer: Retailer,
  invoices: Invoice[],
  orders: SalesOrder[],
  warningThresholdPct = 85,
  additionalOrderAmount = 0
): RetailerCreditSummary {
  const openInvoiceAmount = roundINR(
    invoices
      .filter((inv) => inv.retailerId === retailer.id && inv.status !== 'Reversed' && inv.status !== 'Paid')
      .reduce((sum, inv) => sum + inv.outstandingAmount, 0)
  );

  const overdueAmount = roundINR(
    invoices
      .filter((inv) => inv.retailerId === retailer.id && inv.status === 'Overdue')
      .reduce((sum, inv) => sum + inv.outstandingAmount, 0)
  );

  const pendingOrderAmount = roundINR(
    orders
      .filter(
        (ord) =>
          ord.retailerId === retailer.id &&
          ['Pending Approval', 'Approved', 'Backorder Hold', 'Allocated'].includes(ord.stage) &&
          !ord.linkedInvoiceId
      )
      .reduce((sum, ord) => sum + ord.grandTotal, 0)
  );

  const totalExposure = roundINR(
    retailer.openingBalance + openInvoiceAmount + pendingOrderAmount + Math.max(0, additionalOrderAmount)
  );
  const availableCredit = roundINR(retailer.creditLimit - totalExposure);
  const utilizationPct = retailer.creditLimit > 0 ? roundINR((totalExposure / retailer.creditLimit) * 100) : 100;

  let status: CreditStatus = 'OK';
  if (retailer.status === 'Credit Hold' || totalExposure > retailer.creditLimit) {
    status = 'Blocked';
  } else if (utilizationPct >= warningThresholdPct || overdueAmount > 0) {
    status = 'Warning';
  }

  return {
    retailerId: retailer.id,
    creditLimit: retailer.creditLimit,
    openingBalance: retailer.openingBalance,
    openInvoiceAmount,
    pendingOrderAmount,
    totalExposure,
    availableCredit,
    utilizationPct,
    overdueAmount,
    status,
  };
}

export function deriveInvoiceStatus(invoice: Invoice, asOfDate = new Date().toISOString().slice(0, 10)): InvoiceStatus {
  if (invoice.status === 'Reversed') return 'Reversed';
  const outstanding = roundINR(invoice.netAmount - invoice.paidAmount - invoice.creditNoteAmount);
  if (outstanding <= 0.01) return 'Paid';
  if (invoice.dueDate < asOfDate) return 'Overdue';
  if (invoice.paidAmount > 0 || invoice.creditNoteAmount > 0) return 'Partially Paid';
  return 'Open';
}

export type AgeingBucketKey = 'Current' | '1-15 Days' | '16-30 Days' | '31-60 Days' | '60+ Days';

export function getAgeingBucket(dueDate: string, asOfDate = new Date().toISOString().slice(0, 10)): AgeingBucketKey {
  const due = new Date(`${dueDate}T00:00:00`).getTime();
  const ref = new Date(`${asOfDate}T00:00:00`).getTime();
  const diffDays = Math.floor((ref - due) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Current';
  if (diffDays <= 15) return '1-15 Days';
  if (diffDays <= 30) return '16-30 Days';
  if (diffDays <= 60) return '31-60 Days';
  return '60+ Days';
}

export function generateNextRefCode(prefix: string, existingCodes: string[], pad = 4): string {
  let maxNum = 1000;
  for (const code of existingCodes) {
    const parts = code.split('-');
    const tail = parts[parts.length - 1];
    const num = Number.parseInt(tail, 10);
    if (Number.isFinite(num) && num > maxNum) {
      maxNum = num;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(pad, '0')}`;
}

export const backupSchema = z.object({
  schemaVersion: z.string(),
  products: z.array(z.object({ id: z.string(), refCode: z.string(), sku: z.string(), name: z.string() }).passthrough()),
  lots: z.array(z.object({ id: z.string(), productId: z.string(), lotNumber: z.string() }).passthrough()),
  routes: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() }).passthrough()),
  retailers: z.array(z.object({ id: z.string(), refCode: z.string(), name: z.string(), routeId: z.string() }).passthrough()),
  schemes: z.array(z.object({ id: z.string(), refCode: z.string(), name: z.string() }).passthrough()),
  orders: z.array(z.object({ id: z.string(), refCode: z.string(), retailerId: z.string(), routeId: z.string() }).passthrough()),
  dispatches: z.array(z.object({ id: z.string(), refCode: z.string(), orderId: z.string() }).passthrough()),
  invoices: z.array(z.object({ id: z.string(), refCode: z.string(), retailerId: z.string(), orderId: z.string() }).passthrough()),
  payments: z.array(z.object({ id: z.string(), refCode: z.string(), invoiceId: z.string() }).passthrough()),
  claims: z.array(z.object({ id: z.string(), refCode: z.string(), retailerId: z.string() }).passthrough()),
  staff: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  activities: z.array(z.any()),
  notifications: z.array(z.any()),
  settings: z.object({ companyName: z.string() }).passthrough(),
  lastSavedAt: z.string(),
});

export function validateBackupIntegrity(raw: unknown): {
  valid: boolean;
  errors: string[];
  data?: DistributionDataState;
} {
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const d = raw as DistributionDataState;
  const errors: string[] = [];

  const productIds = new Set(d.products.map((p) => p.id));
  const routeIds = new Set(d.routes.map((r) => r.id));
  const retailerIds = new Set(d.retailers.map((r) => r.id));
  const orderIds = new Set(d.orders.map((o) => o.id));
  const invoiceIds = new Set(d.invoices.map((i) => i.id));

  for (const lot of d.lots) {
    if (!productIds.has(lot.productId)) {
      errors.push(`Lot ${lot.lotNumber} references missing product ${lot.productId}`);
    }
    if (lot.recordedPieces < 0 || lot.reservedPieces < 0 || lot.damagedPieces < 0) {
      errors.push(`Lot ${lot.lotNumber} has negative stock values`);
    }
  }
  for (const ret of d.retailers) {
    if (!routeIds.has(ret.routeId)) {
      errors.push(`Retailer ${ret.name} references missing route ${ret.routeId}`);
    }
  }
  for (const ord of d.orders) {
    if (!retailerIds.has(ord.retailerId)) {
      errors.push(`Order ${ord.refCode} references missing retailer ${ord.retailerId}`);
    }
  }
  for (const dsp of d.dispatches) {
    if (!orderIds.has(dsp.orderId)) {
      errors.push(`Dispatch ${dsp.refCode} references missing order ${dsp.orderId}`);
    }
  }
  for (const pay of d.payments) {
    if (!invoiceIds.has(pay.invoiceId)) {
      errors.push(`Payment ${pay.refCode} references missing invoice ${pay.invoiceId}`);
    }
  }

  // Check duplicate refCodes in orders
  const seenOrders = new Set<string>();
  for (const ord of d.orders) {
    if (seenOrders.has(ord.refCode)) {
      errors.push(`Duplicate order reference code: ${ord.refCode}`);
    }
    seenOrders.add(ord.refCode);
  }

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length === 0 ? d : undefined,
  };
}
