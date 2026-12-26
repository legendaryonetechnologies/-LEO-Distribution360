import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatCasesPieces,
  formatDateShort,
  formatINR,
  getLotAvailablePieces,
  getProductStockSummary,
} from '../../lib/rules';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, activeRole, addLot, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];

  const product = data.products.find((p) => p.id === id);
  const [lotModal, setLotModal] = useState(false);
  const [lotNumber, setLotNumber] = useState('');
  const [mfgDate, setMfgDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 180);
    return d.toISOString().slice(0, 10);
  });
  const [recordedPieces, setRecordedPieces] = useState(240);
  const [warehouseBin, setWarehouseBin] = useState('A-01-05');
  const [lotError, setLotError] = useState('');

  if (!product) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">Product SKU not found.</p>
        <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => navigate('/catalogue')}>
          Back to Catalogue
        </button>
      </div>
    );
  }

  const stock = getProductStockSummary(product.id, data.lots, product.reorderLevelPieces);
  const productLots = data.lots.filter((l) => l.productId === product.id);
  const relatedSchemes = data.schemes.filter(
    (s) => s.eligibleSkuIds.length === 0 || s.eligibleSkuIds.includes(product.id)
  );
  const relatedOrders = data.orders.filter((o) => o.items.some((i) => i.productId === product.id));

  const handleAddLot = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addLot({
      lotNumber,
      productId: product.id,
      mfgDate,
      expiryDate,
      recordedPieces: Number(recordedPieces),
      warehouseBin,
      status: 'Active',
    });
    if (!res.ok) {
      setLotError(res.error || 'Could not add lot.');
      return;
    }
    addToast({ title: 'Batch received', message: `Lot ${lotNumber} added to inventory.`, type: 'success' });
    setLotModal(false);
    setLotNumber('');
    setLotError('');
  };

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => navigate('/catalogue')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-royal-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Product & Pack Catalogue
      </button>

      <PageHeader
        title={product.name}
        subtitle={`${product.sku} · ${product.refCode} · ${product.brand} · ${product.category}`}
        badge={<StatusBadge status={product.status} />}
        actions={
          perms.canManageCatalogue ? (
            <button type="button" className="btn-primary text-xs" onClick={() => setLotModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Receive Batch / Lot
            </button>
          ) : undefined
        }
      />

      {/* Reconciliation Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Recorded', val: stock.recordedPieces, color: 'text-slate-900 dark:text-white' },
          { label: 'Reserved', val: stock.reservedPieces, color: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'Available', val: stock.availablePieces, color: stock.isLowStock ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Dispatched', val: stock.dispatchedPieces, color: 'text-sky-600 dark:text-sky-400' },
          { label: 'Returned (OK)', val: stock.returnedSaleablePieces, color: 'text-citrus-700 dark:text-citrus-400' },
          { label: 'Held / Damaged', val: stock.heldPieces + stock.damagedPieces, color: 'text-amber-600 dark:text-amber-400' },
        ].map((item) => (
          <div key={item.label} className="card p-3.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{item.label}</div>
            <div className={`mt-1 text-xl font-bold ${item.color}`}>{item.val} pcs</div>
            <div className="text-[11px] text-slate-400">{formatCasesPieces(item.val, product.caseConversion)}</div>
          </div>
        ))}
      </div>

      {/* Pricing & Specs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-1">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Pricing & Pack Spec</h3>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between"><dt className="text-slate-500">Base Unit</dt><dd className="font-medium">{product.unit}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Case Conversion</dt><dd className="font-medium">1 cs = {product.caseConversion} pcs</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">MRP (per unit)</dt><dd className="font-semibold">{formatINR(product.mrp)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Distributor Price</dt><dd className="font-medium">{formatINR(product.distributorPrice)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Retailer Price (PTR)</dt><dd className="font-semibold text-royal-700 dark:text-royal-400">{formatINR(product.retailerPrice)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">GST / HSN</dt><dd className="font-medium">{product.taxPct}% · {product.hsnCode}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Reorder Level</dt><dd className="font-medium">{product.reorderLevelPieces} pcs</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Batch Tracking</dt><dd className="font-medium">{product.batchTracking ? 'Enabled' : 'Disabled'}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Revision</dt><dd className="font-medium">Rev {product.revision}</dd></div>
          </dl>
        </div>

        {/* Batch Lots */}
        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Active Warehouse Lots ({productLots.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
                <tr>
                  <th className="px-3.5 py-2">Lot #</th>
                  <th className="px-3.5 py-2">Bin</th>
                  <th className="px-3.5 py-2">Expiry</th>
                  <th className="px-3.5 py-2 text-right">Rec.</th>
                  <th className="px-3.5 py-2 text-right">Res.</th>
                  <th className="px-3.5 py-2 text-right">Avail.</th>
                  <th className="px-3.5 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {productLots.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3.5 py-2 font-mono font-semibold">{l.lotNumber}</td>
                    <td className="px-3.5 py-2">{l.warehouseBin}</td>
                    <td className="px-3.5 py-2">{formatDateShort(l.expiryDate)}</td>
                    <td className="px-3.5 py-2 text-right">{l.recordedPieces}</td>
                    <td className="px-3.5 py-2 text-right text-indigo-600">{l.reservedPieces}</td>
                    <td className="px-3.5 py-2 text-right font-semibold">{getLotAvailablePieces(l)}</td>
                    <td className="px-3.5 py-2"><StatusBadge status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Related Schemes & Orders */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Eligible Trade Schemes ({relatedSchemes.length})</h3>
          {relatedSchemes.length === 0 ? (
            <p className="text-xs text-slate-500">No schemes configured for this SKU.</p>
          ) : (
            <div className="space-y-2">
              {relatedSchemes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/schemes/${s.id}`)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div>
                    <div className="font-semibold text-royal-700 dark:text-royal-400">{s.refCode} · {s.name}</div>
                    <div className="text-slate-500">Min {s.minQtyPieces} pcs · {s.schemeType}</div>
                  </div>
                  <StatusBadge status={s.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Recent Orders Containing SKU ({relatedOrders.length})</h3>
          {relatedOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders placed for this SKU yet.</p>
          ) : (
            <div className="space-y-2">
              {relatedOrders.slice(0, 5).map((o) => {
                const ret = data.retailers.find((r) => r.id === o.retailerId);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => navigate(`/orders/${o.id}`)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="font-semibold text-royal-700 dark:text-royal-400">{o.refCode} · {ret?.name}</div>
                      <div className="text-slate-500">{formatDateShort(o.visitDate)} · {formatINR(o.grandTotal)}</div>
                    </div>
                    <StatusBadge status={o.stage} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={lotModal}
        onClose={() => setLotModal(false)}
        title={`Receive New Lot for ${product.sku}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setLotModal(false)}>Cancel</button>
            <button type="submit" form="add-lot-form" className="btn-primary">Receive Lot</button>
          </>
        }
      >
        <form id="add-lot-form" onSubmit={handleAddLot} className="space-y-3">
          {lotError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{lotError}</div>}
          <div>
            <label className="label-text">Lot / Batch Number *</label>
            <input className="input-field" value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} placeholder="e.g. KVN-26C9" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Mfg Date</label>
              <input type="date" className="input-field" value={mfgDate} onChange={(e) => setMfgDate(e.target.value)} required />
            </div>
            <div>
              <label className="label-text">Expiry Date</label>
              <input type="date" className="input-field" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Received Quantity (pcs)</label>
              <input type="number" min={1} className="input-field" value={recordedPieces} onChange={(e) => setRecordedPieces(Number(e.target.value))} required />
            </div>
            <div>
              <label className="label-text">Warehouse Bin</label>
              <input className="input-field" value={warehouseBin} onChange={(e) => setWarehouseBin(e.target.value)} required />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
