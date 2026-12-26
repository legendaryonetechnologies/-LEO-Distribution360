import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Printer, Send } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import { ROLE_PERMISSIONS, formatDateShort, formatINR } from '../../lib/rules';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';

export function DispatchDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, activeRole, dispatchManifest, confirmDelivery, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];

  const dispatch = data.dispatches.find((d) => d.id === id);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmationNote, setConfirmationNote] = useState('Signed by retailer store manager (Demo)');
  const [deliveredQtyMap, setDeliveredQtyMap] = useState<Record<string, number>>({});
  const [returnLineIdx, setReturnLineIdx] = useState<string>('');
  const [returnQty, setReturnQty] = useState(0);
  const [returnCond, setReturnCond] = useState<'Saleable' | 'Damaged'>('Damaged');
  const [returnReason, setReturnReason] = useState('Transit carton damage');
  const [error, setError] = useState('');

  if (!dispatch) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Dispatch manifest not found.</p>
        <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => navigate('/warehouse')}>Back to Warehouse</button>
      </div>
    );
  }

  const order = data.orders.find((o) => o.id === dispatch.orderId);
  const retailer = data.retailers.find((r) => r.id === dispatch.retailerId);
  const route = data.routes.find((r) => r.id === dispatch.routeId);

  const handleDispatch = () => {
    setError('');
    const res = dispatchManifest(dispatch.id);
    if (!res.ok) {
      setError(res.error || 'Could not dispatch.');
      return;
    }
    addToast({
      title: `Dispatched ${dispatch.refCode}`,
      message: res.invoice ? `Invoice ${res.invoice.refCode} generated automatically.` : 'Stock moved from reserved to dispatched.',
      type: 'success',
    });
  };

  const openConfirmModal = () => {
    const defaults: Record<string, number> = {};
    for (const line of dispatch.items) {
      defaults[line.id] = line.shippedPieces;
    }
    setDeliveredQtyMap(defaults);
    setReturnLineIdx('');
    setReturnQty(0);
    setConfirmOpen(true);
  };

  const handleConfirmDelivery = () => {
    const returns: Array<{ productId: string; lotId: string; quantityPieces: number; condition: 'Saleable' | 'Damaged'; reason: string }> = [];
    if (returnLineIdx && returnQty > 0) {
      const target = dispatch.items.find((l) => l.id === returnLineIdx);
      if (target) {
        returns.push({
          productId: target.productId,
          lotId: target.lotId,
          quantityPieces: returnQty,
          condition: returnCond,
          reason: returnReason,
        });
      }
    }

    const res = confirmDelivery({
      dispatchId: dispatch.id,
      deliveryConfirmation: confirmationNote,
      deliveredQuantities: dispatch.items.map((l) => ({
        lineId: l.id,
        deliveredPieces: deliveredQtyMap[l.id] ?? l.shippedPieces,
      })),
      returns,
    });
    if (!res.ok) {
      setError(res.error || 'Could not confirm delivery.');
      return;
    }
    addToast({ title: 'Delivery confirmed', message: `Manifest ${dispatch.routeManifestNo} updated.`, type: 'success' });
    setConfirmOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <button type="button" onClick={() => navigate('/warehouse')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-royal-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Warehouse & Delivery
        </button>
      </div>

      <PageHeader
        title={`Dispatch ${dispatch.refCode}`}
        subtitle={`Manifest ${dispatch.routeManifestNo} · Picking List ${dispatch.pickingListCode} · ${retailer?.name || ''} (${route?.code})`}
        badge={<StatusBadge status={dispatch.stage} />}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" className="btn-secondary text-xs" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Manifest
            </button>
            {dispatch.stage === 'Picking' && perms.canAllocateDispatch && (
              <button type="button" className="btn-primary text-xs" onClick={handleDispatch}>
                <Send className="h-3.5 w-3.5" /> Dispatch & Generate Invoice
              </button>
            )}
            {dispatch.stage === 'Dispatched' && perms.canRecordReturns && (
              <button type="button" className="btn-citrus text-xs" onClick={openConfirmModal}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Delivery / Returns
              </button>
            )}
          </div>
        }
      />

      {error && <div className="rounded-lg bg-rose-50 px-4 py-2 text-xs text-rose-700">{error}</div>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-4 text-xs">
          <div className="mb-2 font-semibold text-slate-900 dark:text-white">Logistics Summary</div>
          <dl className="space-y-1.5">
            <div className="flex justify-between"><dt className="text-slate-500">Order Ref</dt><dd><button type="button" onClick={() => navigate(`/orders/${dispatch.orderId}`)} className="font-semibold text-royal-700 hover:underline">{order?.refCode}</button></dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Vehicle</dt><dd className="font-medium">{dispatch.vehicleLabel}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Driver</dt><dd className="font-medium">{dispatch.driverName}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Dispatch Date</dt><dd>{formatDateShort(dispatch.dispatchDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Delivered Date</dt><dd>{formatDateShort(dispatch.deliveredDate)}</dd></div>
          </dl>
          {dispatch.deliveryConfirmation && (
            <div className="mt-3 rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
              {dispatch.deliveryConfirmation}
            </div>
          )}
        </div>

        <div className="card overflow-hidden md:col-span-2">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Allocated Lot Lines</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
                <tr>
                  <th className="px-3.5 py-2">SKU</th>
                  <th className="px-3.5 py-2">Lot #</th>
                  <th className="px-3.5 py-2 text-right">Picked</th>
                  <th className="px-3.5 py-2 text-right">Shipped</th>
                  <th className="px-3.5 py-2 text-right">Delivered</th>
                  <th className="px-3.5 py-2 text-right">Shortage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dispatch.items.map((ln) => {
                  const p = data.products.find((x) => x.id === ln.productId);
                  return (
                    <tr key={ln.id}>
                      <td className="px-3.5 py-2 font-medium">{p?.name || 'SKU'}</td>
                      <td className="px-3.5 py-2 font-mono">{ln.lotNumber}</td>
                      <td className="px-3.5 py-2 text-right">{ln.pickedPieces}</td>
                      <td className="px-3.5 py-2 text-right">{ln.shippedPieces}</td>
                      <td className="px-3.5 py-2 text-right font-semibold text-emerald-700">{ln.deliveredPieces}</td>
                      <td className="px-3.5 py-2 text-right text-rose-600">{ln.shortagePieces}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {dispatch.returns.length > 0 && (
        <div className="card p-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Logged Returns ({dispatch.returns.length})</h3>
          <div className="space-y-2 text-xs">
            {dispatch.returns.map((rt) => (
              <div key={rt.id} className="flex flex-wrap items-center justify-between rounded-lg bg-amber-50/70 px-3 py-2 dark:bg-amber-950/20">
                <div>
                  <strong>{data.products.find((p) => p.id === rt.productId)?.name}</strong> · Lot {rt.lotNumber} · {rt.quantityPieces} pcs ({rt.condition})
                  <div className="text-[11px] text-slate-500">{rt.reason}</div>
                </div>
                <strong className="text-amber-800 dark:text-amber-300">Est. {formatINR(rt.creditValue)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={`Confirm Delivery — ${dispatch.refCode}`}
        size="md"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setConfirmOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary" onClick={handleConfirmDelivery}>Save Confirmation</button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="label-text">Delivery Confirmation Note</label>
            <input className="input-field" value={confirmationNote} onChange={(e) => setConfirmationNote(e.target.value)} />
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-slate-700 dark:text-slate-200">Delivered Quantities</div>
            {dispatch.items.map((ln) => {
              const p = data.products.find((x) => x.id === ln.productId);
              return (
                <div key={ln.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
                  <span>{p?.name} (Shipped: {ln.shippedPieces})</span>
                  <input
                    type="number"
                    min={0}
                    max={ln.shippedPieces}
                    className="input-field w-24 py-1 text-right"
                    value={deliveredQtyMap[ln.id] ?? ln.shippedPieces}
                    onChange={(e) => setDeliveredQtyMap((m) => ({ ...m, [ln.id]: Number(e.target.value) }))}
                  />
                </div>
              );
            })}
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="mb-2 font-semibold">Optional Return Entry</div>
            <div className="grid grid-cols-2 gap-2">
              <select className="input-field col-span-2" value={returnLineIdx} onChange={(e) => setReturnLineIdx(e.target.value)}>
                <option value="">No return</option>
                {dispatch.items.map((l) => (
                  <option key={l.id} value={l.id}>{data.products.find((p) => p.id === l.productId)?.name} ({l.lotNumber})</option>
                ))}
              </select>
              {returnLineIdx && (
                <>
                  <input type="number" min={0} placeholder="Qty pcs" className="input-field" value={returnQty} onChange={(e) => setReturnQty(Number(e.target.value))} />
                  <select className="input-field" value={returnCond} onChange={(e) => setReturnCond(e.target.value as 'Saleable' | 'Damaged')}>
                    <option value="Damaged">Damaged Stock</option>
                    <option value="Saleable">Saleable Return</option>
                  </select>
                  <input className="input-field col-span-2" placeholder="Reason" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} />
                </>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
