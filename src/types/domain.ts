export type RoleId =
  | 'owner'
  | 'asm'
  | 'salesperson'
  | 'warehouse'
  | 'accounts';

export type VisitDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export type RetailerChannel = 'General Trade' | 'Modern Trade' | 'Kirana' | 'Supermarket' | 'HoReCa' | 'Pharmacy';

export type OrderStage =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Backorder Hold'
  | 'Allocated'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled'
  | 'Reversed';

export type CreditStatus = 'OK' | 'Warning' | 'Blocked' | 'Override Approved';

export type DispatchStage =
  | 'Picking'
  | 'Ready'
  | 'Dispatched'
  | 'Partially Delivered'
  | 'Delivered'
  | 'Returned'
  | 'Cancelled';

export type InvoiceStatus = 'Open' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Reversed';

export type PaymentMethod = 'Cash' | 'UPI (Demo)' | 'NEFT/RTGS (Demo)' | 'Cheque' | 'Credit Note Adjustment';

export type ClaimType = 'Trade Scheme' | 'Shortage' | 'Damage' | 'Expiry Return' | 'Rate Difference';

export type ClaimStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Credit Note Posted';

export type SchemeType = 'Free Quantity' | 'Percentage Discount' | 'Flat Amount';

export type StackingRule = 'Exclusive' | 'Stackable' | 'Best Value';

export type SchemeStatus = 'Draft' | 'Active' | 'Paused' | 'Expired' | 'Archived';

export type UnitOfMeasure = 'Piece' | 'Pack' | 'Bottle' | 'Jar' | 'Sachet' | 'Box' | 'Case';

export type ProductCategory =
  | 'Beverages'
  | 'Biscuits & Snacks'
  | 'Personal Care'
  | 'Home Care'
  | 'Dairy & Staples'
  | 'Confectionery';

export interface ProductLot {
  id: string;
  lotNumber: string;
  productId: string;
  mfgDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  recordedPieces: number;
  reservedPieces: number;
  dispatchedPieces: number;
  heldPieces: number;
  returnedSaleablePieces: number;
  damagedPieces: number;
  warehouseBin: string;
  status: 'Active' | 'Near Expiry' | 'Quarantine' | 'Depleted';
}

export interface PriceListTier {
  id: string;
  name: string; // e.g., 'General Trade', 'Modern Trade', 'Wholesale'
  discountPct: number;
}

export interface Product {
  id: string;
  refCode: string; // e.g. SKU-1001
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  unit: UnitOfMeasure;
  caseConversion: number; // pieces per case
  mrp: number; // per base unit (piece/pack) in INR
  distributorPrice: number; // per base unit
  retailerPrice: number; // per base unit (PTR)
  taxPct: number; // GST %
  batchTracking: boolean;
  reorderLevelPieces: number;
  hsnCode: string;
  channelPriceOverrides?: Partial<Record<RetailerChannel, number>>;
  status: 'Active' | 'Inactive' | 'Archived';
  updatedAt: string;
  createdAt: string;
  revision: number;
  notes?: string;
}

export interface Route {
  id: string;
  code: string; // e.g. RT-MDU-01
  name: string;
  territory: string; // Tamil Nadu town/area label
  visitDays: VisitDay[];
  salesRepId: string;
  salesRepName: string;
  vehicleLabel: string;
  targetMonthlyOrders: number;
  status: 'Active' | 'Archived';
  updatedAt: string;
}

export interface Retailer {
  id: string;
  refCode: string; // e.g. RET-2001
  name: string;
  ownerName: string;
  channel: RetailerChannel;
  areaLabel: string;
  areaSqFt: number;
  addressLabel: string;
  fullAddress: string;
  contact: string;
  gstLabel: string;
  routeId: string;
  visitDay: VisitDay;
  salesRepId: string;
  salesRepName: string;
  creditLimit: number;
  paymentTermsDays: number;
  paymentTermsLabel: string;
  openingBalance: number;
  active: boolean;
  status: 'Active' | 'Credit Hold' | 'Inactive' | 'Archived';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TradeScheme {
  id: string;
  refCode: string; // e.g. SCH-3001
  name: string;
  description: string;
  schemeType: SchemeType;
  eligibleSkuIds: string[]; // empty = all SKUs
  eligibleChannels: RetailerChannel[]; // empty = all channels
  minQtyPieces: number;
  freeQtyPieces: number;
  discountPct: number;
  flatDiscountAmount: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  stackingRule: StackingRule;
  maxRedemptions: number;
  redemptionsUsed: number;
  status: SchemeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OrderLineItem {
  id: string;
  productId: string;
  skuLabel: string;
  productName: string;
  caseConversion: number;
  orderedCases: number;
  orderedPieces: number;
  totalPieces: number;
  unitPriceSnapshot: number; // PTR snapshot at order time
  mrpSnapshot: number;
  taxPctSnapshot: number;
  appliedSchemeId?: string;
  appliedSchemeCode?: string;
  freePieces: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
  allocatedLotIds: string[];
  dispatchedPieces: number;
}

export interface SalesOrder {
  id: string;
  refCode: string; // e.g. ORD-4001
  retailerId: string;
  routeId: string;
  visitDate: string; // YYYY-MM-DD
  deliveryDate: string; // YYYY-MM-DD
  salesRepId: string;
  salesRepName: string;
  visitOutcome: 'Order Taken' | 'Follow-up' | 'Stock Full' | 'Closed Shop' | 'Payment Only';
  items: OrderLineItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  creditStatus: CreditStatus;
  creditSnapshotExposure: number;
  creditSnapshotLimit: number;
  stage: OrderStage;
  approvalNotes?: string;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  linkedDispatchIds: string[];
  linkedInvoiceId?: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
}

export interface ReturnLineItem {
  id: string;
  productId: string;
  lotId: string;
  lotNumber: string;
  quantityPieces: number;
  condition: 'Saleable' | 'Damaged';
  reason: string;
  creditValue: number;
}

export interface DispatchLineItem {
  id: string;
  orderLineId: string;
  productId: string;
  lotId: string;
  lotNumber: string;
  pickedPieces: number;
  shippedPieces: number;
  deliveredPieces: number;
  shortagePieces: number;
}

export interface DispatchRecord {
  id: string;
  refCode: string; // e.g. DSP-5001
  routeManifestNo: string; // e.g. MAN-MDU-001
  orderId: string;
  retailerId: string;
  routeId: string;
  pickingListCode: string;
  vehicleLabel: string;
  driverName: string;
  dispatchDate: string;
  expectedDeliveryDate: string;
  deliveredDate?: string;
  deliveryConfirmation?: string;
  items: DispatchLineItem[];
  returns: ReturnLineItem[];
  totalShippedPieces: number;
  totalDeliveredPieces: number;
  stage: DispatchStage;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  refCode: string; // e.g. INV-6001
  orderId: string;
  dispatchId?: string;
  retailerId: string;
  routeId: string;
  invoiceDate: string;
  dueDate: string;
  grossAmount: number;
  discountAmount: number;
  taxAmount: number;
  netAmount: number;
  paidAmount: number;
  creditNoteAmount: number;
  outstandingAmount: number;
  status: InvoiceStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentCollection {
  id: string;
  refCode: string; // e.g. PAY-7001
  retailerId: string;
  invoiceId: string;
  routeId: string;
  amount: number;
  receivedDate: string;
  method: PaymentMethod;
  referenceNote: string;
  collectedBy: string;
  isSimulated: boolean;
  isReversed?: boolean;
  reversedReason?: string;
  createdAt: string;
}

export interface ClaimRecord {
  id: string;
  refCode: string; // e.g. CLM-8001
  retailerId: string;
  invoiceId?: string;
  orderId?: string;
  schemeId?: string;
  claimType: ClaimType;
  amount: number;
  shortageDamageNote: string;
  submittedDate: string;
  status: ClaimStatus;
  resolution?: string;
  creditNoteNo?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actorRole: RoleId;
  actorName: string;
  module: 'Catalogue' | 'Retailers' | 'Schemes' | 'Orders' | 'Warehouse' | 'Collections' | 'Settings' | 'System';
  entityType: string;
  entityId?: string;
  entityRef?: string;
  action: string;
  summary: string;
  severity: 'info' | 'success' | 'warning' | 'error';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  link?: string;
  type: 'approval' | 'credit' | 'stock' | 'delivery' | 'claim' | 'info';
}

export interface StaffMember {
  id: string;
  name: string;
  role: RoleId;
  phone: string;
  territory: string;
  active: boolean;
}

export interface BusinessSettings {
  companyName: string;
  branchName: string;
  tagline: string;
  address: string;
  cityState: string;
  phone: string;
  email: string;
  gstinDemo: string;
  currencySymbol: string;
  currencyCode: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  defaultPaymentTermsDays: number;
  creditWarningThresholdPct: number; // e.g. 85%
  allowBackorderHold: boolean;
  requireApprovalAboveAmount: number;
  autoApplyBestScheme: boolean;
  workingHours: string;
  workingDays: VisitDay[];
  invoiceFooterNote: string;
  showLogoOnPrint: boolean;
  numberingPrefixes: {
    sku: string;
    retailer: string;
    scheme: string;
    order: string;
    dispatch: string;
    invoice: string;
    payment: string;
    claim: string;
  };
  categories: ProductCategory[];
  addressLabels: string[];
  notificationsEnabled: {
    creditAlerts: boolean;
    lowStockAlerts: boolean;
    pendingApprovals: boolean;
    overdueInvoices: boolean;
  };
}

export interface DistributionDataState {
  schemaVersion: string;
  products: Product[];
  lots: ProductLot[];
  routes: Route[];
  retailers: Retailer[];
  schemes: TradeScheme[];
  orders: SalesOrder[];
  dispatches: DispatchRecord[];
  invoices: Invoice[];
  payments: PaymentCollection[];
  claims: ClaimRecord[];
  staff: StaffMember[];
  activities: ActivityEvent[];
  notifications: AppNotification[];
  settings: BusinessSettings;
  lastSavedAt: string;
}

export interface RolePermissionSet {
  roleId: RoleId;
  label: string;
  description: string;
  badgeColor: string;
  canManageCatalogue: boolean;
  canManageRetailers: boolean;
  canManageSchemes: boolean;
  canCreateOrders: boolean;
  canApproveOrders: boolean;
  canAllocateDispatch: boolean;
  canRecordReturns: boolean;
  canCollectPayments: boolean;
  canApproveClaims: boolean;
  canManageSettings: boolean;
  canExport: boolean;
  canArchive: boolean;
}
