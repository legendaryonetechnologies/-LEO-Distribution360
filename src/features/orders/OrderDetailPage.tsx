import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Printer, Truck, XCircle } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatDateShort,
  formatINR,
  getLotAvailablePieces,
} from '../../lib/rules';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';

export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    data,
    activeRole,
    transitionOrderStage,
    allocateAndCreateDispatch,
    addToast,
  } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];

  const order = data.orders.find((o) => o.id === id);
  const [overrideCredit, setOverrideCredit] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');
  const [allocOpen, setAllocOpen] = useState(false);
  const [vehicle, setVehicle] = useState('TN-58-DEMO-101 (Ace Van)');
  const [driverName, setDriverName] = useState('Ramesh K.');
  const [allocSelections, setAllocSelections] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState('');

  if (!order) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Order not found.</p>
        <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => navigate('/orders')}>Back to Orders</button>
      </div>
    );
  }

  const retailer = data.retailers.find((r) => r.id === order.retailerId);
  const route = data.routes.find((r) => r.id === order.routeId);
  const linkedInvoice = data.invoices.find((i) => i.id === order.linkedInvoiceId);
  const linkedDispatches = data.dispatches.filter((d) => order.linkedDispatchIds.includes(d.id));
  const cur = data.settings.currencySymbol;

  const handleTransition = (nextStage: typeof order.stage) => {
    setActionError('');
    const res = transitionOrderStage(order.id, nextStage, approvalNote || undefined, overrideCredit);
    if (!res.ok) {
      setActionError(res.error || 'Action failed.');
      return;
    }
    addToast({ title: `Order ${order.refCode} → ${nextStage}`, type: 'success' });
    setApprovalNote('');
  };

  const openAllocate = () => {
    const defaults: Record<string, string> = {};
    for (const ln of order.items) {
      const lot = data.lots.find((l) => l.productId === ln.productId && getLotAvailablePieces(l) >= ln.totalPieces);
      if (lot) defaults[ln.id] = lot.id;
      else {
        const anyLot = data.lots.find((l) => l.productId === ln.productId && getLotAvailablePieces(l) > 0);
        if (anyLot) defaults[ln.id] = anyLot.id;
      }
    }
    setAllocSelections(defaults);
    setActionError('');
    setAllocOpen(true);
  };

  const handleAllocate = () => {
    const allocations = order.items
      .map((ln) => ({
        orderLineId: ln.id,
        productId: ln.productId,
        lotId: allocSelections[ln.id] || '',
        pieces: ln.totalPieces,
      }))
      .filter((a) => a.lotId);
    const res = allocateAndCreateDispatch({
      orderId: order.id,
      vehicleLabel: vehicle,
      driverName,
      expectedDeliveryDate: order.deliveryDate,
      allocations,
    });
    if (!res.ok || !res.dispatch) {
      setActionError(res.error || 'Allocation failed.');
      return;
    }
    addToast({ title: `Reserved stock & created ${res.dispatch.refCode}`, type: 'success' });
    setAllocOpen(false);
    navigate(`/warehouse/${res.dispatch.id}`);
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <button type="button" onClick={() => navigate('/orders')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-royal-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Field Order Desk
        </button>
      </div>

      <PageHeader
        title={`Order ${order.refCode}`}
        subtitle={`${retailer?.name || 'Retailer'} · ${route?.code} (${route?.name}) · Visit ${formatDateShort(order.visitDate)} · Rev ${order.revision}`}
        badge={
          <>
            <StatusBadge status={order.stage} />
            <StatusBadge status={order.creditStatus} />
          </>
        }
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" className="btn-secondary text-xs" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Slip
            </button>
            {order.stage === 'Draft' && (
              <button type="button" className="btn-primary text-xs" onClick={() => handleTransition('Pending Approval')}>
                Submit for Approval
              </button>
            )}
            {['Pending Approval', 'Backorder Hold'].includes(order.stage) && perms.canApproveOrders && (
              <button type="button" className="btn-citrus text-xs" onClick={() => handleTransition('Approved')}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Order
              </button>
            )}
            {order.stage === 'Approved' && perms.canAllocateDispatch && (
              <button type="button" className="btn-primary text-xs" onClick={openAllocate}>
                <Truck className="h-3.5 w-3.5" /> Allocate Stock & Pick
              </button>
            )}
            {['Draft', 'Pending Approval', 'Backorder Hold', 'Approved', 'Allocated'].includes(order.stage) && (
              <button type="button" className="btn-danger text-xs" onClick={() => handleTransition('Cancelled')}>
                <XCircle className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>
        }
      />

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      {/* Approval / Override Bar */}
      {['Pending Approval', 'Backorder Hold'].includes(order.stage) && perms.canApproveOrders && (
        <div className="no-print card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <input
              className="input-field text-xs"
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              placeholder="Optional approval / override remarks..."
            />
          </div>
          {order.creditStatus === 'Blocked' && (
            <label className="flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              <input type="checkbox" checked={overrideCredit} onChange={(e) => setOverrideCredit(e.target.checked)} className="h-4 w-4 rounded" />
              Approve with Credit Override
            </label>
          )}
        </div>
      )}

      {/* Line Items */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Order Lines (Price Snapshots)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
              <tr>
                <th className="px-4 py-2.5">SKU / Product</th>
                <th className="px-4 py-2.5 text-right">Cases / Pcs</th>
                <th className="px-4 py-2.5 text-right">PTR Snapshot</th>
                <th className="px-4 py-2.5">Scheme</th>
                <th className="px-4 py-2.5 text-right">Discount</th>
                <th className="px-4 py-2.5 text-right">GST</th>
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {order.items.map((ln) => (
                <tr key={ln.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-white">{ln.productName}</div>
                    <div className="text-[11px] text-slate-500">{ln.skuLabel} · MRP {formatINR(ln.mrpSnapshot, cur)}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right">{ln.orderedCases} cs + {ln.orderedPieces} pc ({ln.totalPieces})</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(ln.unitPriceSnapshot, cur)}</td>
                  <td className="px-4 py-2.5">
                    {ln.appliedSchemeCode ? (
                      <span className="rounded bg-citrus-100 px-1.5 py-0.5 text-[10px] font-semibold text-citrus-800">
                        {ln.appliedSchemeCode}{ln.freePieces > 0 ? ` (+${ln.freePieces} free)` : ''}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-emerald-600">{formatINR(ln.discountAmount, cur)}</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(ln.taxAmount, cur)} ({ln.taxPctSnapshot}%)</td>
                  <td className="px-4 py-2.5 text-right font-bold">{formatINR(ln.lineTotal, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-end gap-6 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
          <span>Subtotal: <strong>{formatINR(order.subtotal, cur)}</strong></span>
          <span className="text-emerald-600">Discount: <strong>-{formatINR(order.discountTotal, cur)}</strong></span>
          <span>Tax (GST): <strong>{formatINR(order.taxTotal, cur)}</strong></span>
          <span className="text-sm font-bold text-royal-800 dark:text-citrus-400">Grand Total: {formatINR(order.grandTotal, cur)}</span>
        </div>
      </div>

      {/* Linked Records */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Linked Dispatches ({linkedDispatches.length})</h3>
          {linkedDispatches.length === 0 ? (
            <p className="text-xs text-slate-500">Not allocated to a warehouse manifest yet.</p>
          ) : (
            linkedDispatches.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => navigate(`/warehouse/${d.id}`)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800"
              >
                <div>
                  <div className="font-semibold text-royal-700">{d.refCode} · {d.routeManifestNo}</div>
                  <div className="text-slate-500">{d.vehicleLabel}</div>
                </div>
                <StatusBadge status={d.stage} />
              </button>
            ))
          )}
        </div>

        <div className="card p-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Linked Invoice & Credit Snapshot</h3>
          {linkedInvoice ? (
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800"
            >
              <div>
                <div className="font-semibold text-royal-700">{linkedInvoice.refCode}</div>
                <div className="text-slate-500">Due {formatDateShort(linkedInvoice.dueDate)} · Bal {formatINR(linkedInvoice.outstandingAmount, cur)}</div>
              </div>
              <StatusBadge status={linkedInvoice.status} />
            </button>
          ) : (
            <p className="text-xs text-slate-500">Invoice will be generated automatically on warehouse dispatch.</p>
          )}
          <div className="mt-3 text-[11px] text-slate-500">
            Credit snapshot at order time: {formatINR(order.creditSnapshotExposure, cur)} / Limit {formatINR(order.creditSnapshotLimit, cur)}
          </div>
        </div>
      </div>

      {/* Allocate Lot Modal */}
      <Modal
        open={allocOpen}
        onClose={() => setAllocOpen(false)}
        title={`Allocate Batch Lots — ${order.refCode}`}
        subtitle="Reserves lot stock atomically and creates a picking list manifest."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setAllocOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary" onClick={handleAllocate}>Reserve & Create Picking List</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-text">Vehicle Label</label>
              <input className="input-field" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
            </div>
            <div>
              <label className="label-text">Driver Name</label>
              <input className="input-field" value={driverName} onChange={(e) => setDriverName(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            {order.items.map((ln) => {
              const skuLots = data.lots.filter((l) => l.productId === ln.productId);
              return (
                <div key={ln.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <div className="mb-1.5 flex justify-between">
                    <span className="font-semibold">{ln.productName}</span>
                    <span className="text-royal-700 font-semibold">Need {ln.totalPieces} pcs</span>
                  </div>
                  <select
                    className="input-field text-xs"
                    value={allocSelections[ln.id] || ''}
                    onChange={(e) => setAllocSelections((cur) => ({ ...cur, [ln.id]: e.target.value }))}
                  >
                    <option value="">-- Select Batch Lot --</option>
                    {skuLots.map((l) => {
                      const avail = getLotAvailablePieces(l);
                      return (
                        <option key={l.id} value={l.id} disabled={avail <= 0}>
                          {l.lotNumber} · Bin {l.warehouseBin} · Exp {formatDateShort(l.expiryDate)} · Avail {avail} pcs ({l.status})
                        </option>
                      );
                    })}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
}
