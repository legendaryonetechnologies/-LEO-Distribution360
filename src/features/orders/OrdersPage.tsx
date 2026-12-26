import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  Download,
  Kanban,
  List,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  calculateLineAmounts,
  findBestScheme,
  formatDateShort,
  formatINR,
  getProductStockSummary,
  getRetailerCreditSummary,
  getUnitPriceForChannel,
  roundINR,
  toBasePieces,
} from '../../lib/rules';
import { exportToCSV } from '../../lib/export';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';
import { OrderLineItem, OrderStage, SalesOrder } from '../../types/domain';

const KANBAN_STAGES: OrderStage[] = [
  'Draft',
  'Pending Approval',
  'Backorder Hold',
  'Approved',
  'Allocated',
  'Dispatched',
  'Delivered',
];

export function OrdersPage() {
  const { data, activeRole, createOrder, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [stageFilter, setStageFilter] = useState('all');
  const [routeFilter, setRouteFilter] = useState('all');

  const [cartOpen, setCartOpen] = useState(params.get('new') === '1');
  const [cartRetailerId, setCartRetailerId] = useState(params.get('retailer') || data.retailers[0]?.id || '');
  const [cartVisitDate, setCartVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [cartDeliveryDate, setCartDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [cartNotes, setCartNotes] = useState('');
  const [cartLines, setCartLines] = useState<Array<{ productId: string; cases: number; pieces: number }>>([]);
  const [selectedSkuToAdd, setSelectedSkuToAdd] = useState(data.products[0]?.id || '');
  const [addCases, setAddCases] = useState(2);
  const [addPieces, setAddPieces] = useState(0);
  const [cartError, setCartError] = useState('');

  const selectedRetailer = data.retailers.find((r) => r.id === cartRetailerId);

  // Build preview line items with price snapshot & best eligible scheme
  const previewLines = useMemo<OrderLineItem[]>(() => {
    if (!selectedRetailer) return [];
    return cartLines
      .map((ln, idx) => {
        const prod = data.products.find((p) => p.id === ln.productId);
        if (!prod) return null;
        const totalPieces = toBasePieces(ln.cases, ln.pieces, prod.caseConversion);
        const unitPrice = getUnitPriceForChannel(prod, selectedRetailer.channel);
        const bestScheme = data.settings.autoApplyBestScheme
          ? findBestScheme(data.schemes, {
              productId: prod.id,
              retailerChannel: selectedRetailer.channel,
              quantityPieces: totalPieces,
              unitPrice,
              asOfDate: cartVisitDate,
            })
          : null;
        const calc = calculateLineAmounts({
          totalPieces,
          unitPrice,
          taxPct: prod.taxPct,
          discountAmount: bestScheme?.discountAmount || 0,
        });
        return {
          id: `tmp-${idx}`,
          productId: prod.id,
          skuLabel: prod.sku,
          productName: prod.name,
          caseConversion: prod.caseConversion,
          orderedCases: ln.cases,
          orderedPieces: ln.pieces,
          totalPieces,
          unitPriceSnapshot: unitPrice,
          mrpSnapshot: prod.mrp,
          taxPctSnapshot: prod.taxPct,
          appliedSchemeId: bestScheme?.scheme.id,
          appliedSchemeCode: bestScheme?.scheme.refCode,
          freePieces: bestScheme?.freePieces || 0,
          discountAmount: bestScheme?.discountAmount || 0,
          taxableAmount: calc.taxableAmount,
          taxAmount: calc.taxAmount,
          lineTotal: calc.lineTotal,
          allocatedLotIds: [],
          dispatchedPieces: 0,
        } as OrderLineItem;
      })
      .filter(Boolean) as OrderLineItem[];
  }, [cartLines, data.products, data.schemes, data.settings.autoApplyBestScheme, selectedRetailer, cartVisitDate]);

  const cartTotals = useMemo(() => {
    const subtotal = roundINR(previewLines.reduce((s, l) => s + l.totalPieces * l.unitPriceSnapshot, 0));
    const discountTotal = roundINR(previewLines.reduce((s, l) => s + l.discountAmount, 0));
    const taxTotal = roundINR(previewLines.reduce((s, l) => s + l.taxAmount, 0));
    const grandTotal = roundINR(previewLines.reduce((s, l) => s + l.lineTotal, 0));
    return { subtotal, discountTotal, taxTotal, grandTotal };
  }, [previewLines]);

  const creditCheck = useMemo(() => {
    if (!selectedRetailer) return null;
    return getRetailerCreditSummary(
      selectedRetailer,
      data.invoices,
      data.orders,
      data.settings.creditWarningThresholdPct,
      cartTotals.grandTotal
    );
  }, [selectedRetailer, data.invoices, data.orders, data.settings.creditWarningThresholdPct, cartTotals.grandTotal]);

  const handleAddLine = () => {
    const prod = data.products.find((p) => p.id === selectedSkuToAdd);
    if (!prod) return;
    const total = toBasePieces(addCases, addPieces, prod.caseConversion);
    if (total <= 0) {
      setCartError('Enter at least 1 case or loose piece.');
      return;
    }
    setCartError('');
    setCartLines((cur) => {
      const existing = cur.find((x) => x.productId === selectedSkuToAdd);
      if (existing) {
        return cur.map((x) =>
          x.productId === selectedSkuToAdd
            ? { ...x, cases: x.cases + addCases, pieces: x.pieces + addPieces }
            : x
        );
      }
      return [...cur, { productId: selectedSkuToAdd, cases: addCases, pieces: addPieces }];
    });
  };

  const handleCreateOrder = (submitImmediately: boolean) => {
    if (!selectedRetailer) {
      setCartError('Please select a retailer.');
      return;
    }
    if (previewLines.length === 0) {
      setCartError('Add at least one SKU to the order cart.');
      return;
    }
    const res = createOrder({
      retailerId: selectedRetailer.id,
      routeId: selectedRetailer.routeId,
      visitDate: cartVisitDate,
      deliveryDate: cartDeliveryDate,
      salesRepId: selectedRetailer.salesRepId,
      salesRepName: selectedRetailer.salesRepName,
      visitOutcome: 'Order Taken',
      items: previewLines.map((l, idx) => ({ ...l, id: `ol-${Date.now()}-${idx}` })),
      subtotal: cartTotals.subtotal,
      discountTotal: cartTotals.discountTotal,
      taxTotal: cartTotals.taxTotal,
      grandTotal: cartTotals.grandTotal,
      stage: 'Draft',
      notes: cartNotes,
      submitImmediately,
    });
    if (!res.ok || !res.order) {
      setCartError(res.error || 'Could not create order.');
      return;
    }
    addToast({
      title: `Order ${res.order.refCode} created`,
      message: `Stage: ${res.order.stage} · ${formatINR(res.order.grandTotal)}`,
      type: res.order.stage === 'Backorder Hold' ? 'warning' : 'success',
    });
    setCartLines([]);
    setCartNotes('');
    setCartOpen(false);
    setParams({});
    navigate(`/orders/${res.order.id}`);
  };

  const filtered = useMemo(
    () =>
      data.orders.filter((o) => {
        if (stageFilter !== 'all' && o.stage !== stageFilter) return false;
        if (routeFilter !== 'all' && o.routeId !== routeFilter) return false;
        return true;
      }),
    [data.orders, stageFilter, routeFilter]
  );

  const cur = data.settings.currencySymbol;

  const columns: ColumnDef<SalesOrder>[] = [
    {
      key: 'ref',
      header: 'Order / Visit',
      sortValue: (o) => o.refCode,
      accessor: (o) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{o.refCode}</div>
          <div className="text-[11px] text-slate-400">Visit {formatDateShort(o.visitDate)}</div>
        </div>
      ),
    },
    {
      key: 'retailer',
      header: 'Retailer / Route',
      sortValue: (o) => data.retailers.find((r) => r.id === o.retailerId)?.name || '',
      accessor: (o) => {
        const ret = data.retailers.find((r) => r.id === o.retailerId);
        const rt = data.routes.find((r) => r.id === o.routeId);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-900 dark:text-white">{ret?.name || 'Retailer'}</div>
            <div className="text-slate-500">{rt?.code} · {o.salesRepName}</div>
          </div>
        );
      },
    },
    {
      key: 'items',
      header: 'Lines / Qty',
      accessor: (o) => {
        const pcs = o.items.reduce((s, i) => s + i.totalPieces, 0);
        const free = o.items.reduce((s, i) => s + i.freePieces, 0);
        return (
          <div className="text-xs">
            <div className="font-medium">{o.items.length} SKU · {pcs} pcs</div>
            {free > 0 && <div className="text-emerald-600">+{free} free scheme pcs</div>}
          </div>
        );
      },
    },
    {
      key: 'total',
      header: 'Grand Total',
      align: 'right',
      sortValue: (o) => o.grandTotal,
      accessor: (o) => (
        <div className="text-xs">
          <div className="font-bold text-slate-900 dark:text-white">{formatINR(o.grandTotal, cur)}</div>
          {o.discountTotal > 0 && <div className="text-emerald-600">-{formatINR(o.discountTotal, cur)} disc</div>}
        </div>
      ),
    },
    {
      key: 'credit',
      header: 'Credit Check',
      sortValue: (o) => o.creditStatus,
      accessor: (o) => <StatusBadge status={o.creditStatus} />,
    },
    {
      key: 'stage',
      header: 'Stage',
      sortValue: (o) => o.stage,
      accessor: (o) => <StatusBadge status={o.stage} />,
    },
    {
      key: 'delivery',
      header: 'Delivery Date',
      sortValue: (o) => o.deliveryDate,
      accessor: (o) => <span className="text-xs text-slate-500">{formatDateShort(o.deliveryDate)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Field Order Desk"
        subtitle="Capture retailer orders with live PTR snapshots, automatic scheme evaluation, stock & credit checks."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setView('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${view === 'list' ? 'bg-royal-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView('kanban')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${view === 'kanban' ? 'bg-royal-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                <Kanban className="h-3.5 w-3.5" /> Pipeline
              </button>
            </div>
            {perms.canExport && (
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() =>
                  exportToCSV(
                    'leo-orders.csv',
                    filtered.map((o) => ({
                      OrderRef: o.refCode,
                      Retailer: data.retailers.find((r) => r.id === o.retailerId)?.name || '',
                      Route: data.routes.find((r) => r.id === o.routeId)?.code || '',
                      VisitDate: o.visitDate,
                      GrandTotal: o.grandTotal,
                      CreditStatus: o.creditStatus,
                      Stage: o.stage,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {perms.canCreateOrders && (
              <button type="button" className="btn-primary text-xs" onClick={() => setCartOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Order Cart
              </button>
            )}
          </>
        }
      />

      {view === 'list' ? (
        <DataTable
          data={filtered}
          columns={columns}
          searchPlaceholder="Search order ref, retailer..."
          searchFn={(o, q) => {
            const ret = data.retailers.find((r) => r.id === o.retailerId);
            return o.refCode.toLowerCase().includes(q) || Boolean(ret?.name.toLowerCase().includes(q));
          }}
          onRowClick={(o) => navigate(`/orders/${o.id}`)}
          emptyIcon={<ClipboardList className="h-5 w-5" />}
          filterBar={
            <>
              <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                <option value="all">All Stages</option>
                {KANBAN_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                <option value="Cancelled">Cancelled</option>
                <option value="Reversed">Reversed</option>
              </select>
              <select value={routeFilter} onChange={(e) => setRouteFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                <option value="all">All Routes</option>
                {data.routes.map((rt) => <option key={rt.id} value={rt.id}>{rt.code}</option>)}
              </select>
            </>
          }
        />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {KANBAN_STAGES.map((stage) => {
            const list = filtered.filter((o) => o.stage === stage);
            return (
              <div key={stage} className="w-64 shrink-0 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{stage}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">
                    {list.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {list.map((o) => {
                    const ret = data.retailers.find((r) => r.id === o.retailerId);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => navigate(`/orders/${o.id}`)}
                        className="card block w-full p-2.5 text-left text-xs transition hover:border-royal-400"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-royal-700 dark:text-royal-400">{o.refCode}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{formatINR(o.grandTotal, cur)}</span>
                        </div>
                        <div className="mt-1 truncate font-medium text-slate-700 dark:text-slate-300">{ret?.name}</div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span className="text-[10px] text-slate-500">{formatDateShort(o.visitDate)}</span>
                          <StatusBadge status={o.creditStatus} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Cart Modal */}
      <Modal
        open={cartOpen}
        onClose={() => { setCartOpen(false); setParams({}); }}
        title="New Field Order Cart"
        subtitle="Prices are snapshotted at order creation. Eligible trade schemes apply automatically."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCartOpen(false)}>Cancel</button>
            <button type="button" className="btn-secondary" onClick={() => handleCreateOrder(false)}>Save as Draft</button>
            <button type="button" className="btn-primary" onClick={() => handleCreateOrder(true)}>
              <ShoppingCart className="h-3.5 w-3.5" /> Submit Order
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {cartError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{cartError}</div>}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Retailer *</label>
              <select className="input-field" value={cartRetailerId} onChange={(e) => setCartRetailerId(e.target.value)}>
                {data.retailers.filter((r) => r.status !== 'Archived').map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({r.channel})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Visit Date</label>
              <input type="date" className="input-field" value={cartVisitDate} onChange={(e) => setCartVisitDate(e.target.value)} />
            </div>
            <div>
              <label className="label-text">Requested Delivery Date</label>
              <input type="date" className="input-field" value={cartDeliveryDate} onChange={(e) => setCartDeliveryDate(e.target.value)} />
            </div>
          </div>

          {creditCheck && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                creditCheck.status === 'Blocked'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                  : creditCheck.status === 'Warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              }`}
            >
              <span>
                <strong>Credit Check: {creditCheck.status}</strong> — Projected exposure {formatINR(creditCheck.totalExposure, cur)} / Limit {formatINR(creditCheck.creditLimit, cur)}
              </span>
              {creditCheck.status === 'Blocked' && (
                <span className="font-semibold">Submitting will place on Backorder Hold.</span>
              )}
            </div>
          )}

          {/* Add SKU Bar */}
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-6">
              <label className="label-text">Add SKU to Cart</label>
              <select className="input-field" value={selectedSkuToAdd} onChange={(e) => setSelectedSkuToAdd(e.target.value)}>
                {data.products.filter((p) => p.status === 'Active').map((p) => {
                  const st = getProductStockSummary(p.id, data.lots);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (1cs={p.caseConversion}, Avail: {st.availablePieces} pcs)
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Cases</label>
              <input type="number" min={0} className="input-field" value={addCases} onChange={(e) => setAddCases(Math.max(0, Number(e.target.value)))} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Loose pcs</label>
              <input type="number" min={0} className="input-field" value={addPieces} onChange={(e) => setAddPieces(Math.max(0, Number(e.target.value)))} />
            </div>
            <div className="sm:col-span-2">
              <button type="button" className="btn-citrus w-full text-xs" onClick={handleAddLine}>
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Cart Table */}
          {previewLines.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">PTR Snapshot</th>
                    <th className="px-3 py-2">Scheme</th>
                    <th className="px-3 py-2 text-right">GST</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                    <th className="w-8 px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {previewLines.map((ln) => (
                    <tr key={ln.id}>
                      <td className="px-3 py-2">
                        <div className="font-semibold">{ln.productName}</div>
                        <div className="text-[10px] text-slate-400">{ln.skuLabel}</div>
                      </td>
                      <td className="px-3 py-2 text-right">{ln.orderedCases}cs + {ln.orderedPieces}pc ({ln.totalPieces})</td>
                      <td className="px-3 py-2 text-right">{formatINR(ln.unitPriceSnapshot, cur)}</td>
                      <td className="px-3 py-2">
                        {ln.appliedSchemeCode ? (
                          <span className="rounded bg-citrus-100 px-1.5 py-0.5 text-[10px] font-semibold text-citrus-800">
                            {ln.appliedSchemeCode} {ln.freePieces > 0 ? `(+${ln.freePieces} free)` : `(-${formatINR(ln.discountAmount, cur)})`}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">{formatINR(ln.taxAmount, cur)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatINR(ln.lineTotal, cur)}</td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => setCartLines((c) => c.filter((x) => x.productId !== ln.productId))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="label-text">Order Notes</label>
              <input className="input-field" value={cartNotes} onChange={(e) => setCartNotes(e.target.value)} placeholder="Delivery slot or special instructions..." />
            </div>
            <div className="w-full space-y-1 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800 sm:w-64">
              <div className="flex justify-between"><span className="text-slate-500">Subtotal:</span><span>{formatINR(cartTotals.subtotal, cur)}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Scheme Discount:</span><span>-{formatINR(cartTotals.discountTotal, cur)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">GST Tax:</span><span>{formatINR(cartTotals.taxTotal, cur)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold dark:border-slate-700"><span>Grand Total:</span><span>{formatINR(cartTotals.grandTotal, cur)}</span></div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
