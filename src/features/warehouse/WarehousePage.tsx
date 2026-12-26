import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Download, PackageCheck, Truck } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatDateShort,
  getLotAvailablePieces,
} from '../../lib/rules';
import { exportToCSV } from '../../lib/export';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { PageHeader, StatusBadge } from '../../components/ui/common';
import { DispatchRecord, ProductLot } from '../../types/domain';

export function WarehousePage() {
  const { data, activeRole } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const navigate = useNavigate();

  const [tab, setTab] = useState<'dispatches' | 'stock'>('dispatches');
  const [stageFilter, setStageFilter] = useState('all');

  const filteredDispatches = useMemo(
    () => data.dispatches.filter((d) => stageFilter === 'all' || d.stage === stageFilter),
    [data.dispatches, stageFilter]
  );

  const dispatchColumns: ColumnDef<DispatchRecord>[] = [
    {
      key: 'ref',
      header: 'Dispatch / Manifest',
      sortValue: (d) => d.refCode,
      accessor: (d) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{d.refCode}</div>
          <div className="font-mono text-[10px] text-slate-400">{d.routeManifestNo} · {d.pickingListCode}</div>
        </div>
      ),
    },
    {
      key: 'order',
      header: 'Order / Retailer',
      accessor: (d) => {
        const ord = data.orders.find((o) => o.id === d.orderId);
        const ret = data.retailers.find((r) => r.id === d.retailerId);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-900 dark:text-white">{ord?.refCode || '—'} · {ret?.name || 'Retailer'}</div>
            <div className="text-slate-500">{data.routes.find((r) => r.id === d.routeId)?.code}</div>
          </div>
        );
      },
    },
    {
      key: 'vehicle',
      header: 'Vehicle / Driver',
      accessor: (d) => (
        <div className="text-xs">
          <div className="font-medium">{d.vehicleLabel}</div>
          <div className="text-slate-500">{d.driverName}</div>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Shipped / Del.',
      align: 'right',
      accessor: (d) => (
        <div className="text-xs">
          <div className="font-semibold">{d.totalShippedPieces} / {d.totalDeliveredPieces} pcs</div>
          {d.returns.length > 0 && <div className="text-amber-600">{d.returns.length} return line(s)</div>}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Dispatch Date',
      sortValue: (d) => d.dispatchDate,
      accessor: (d) => <span className="text-xs text-slate-500">{formatDateShort(d.dispatchDate)}</span>,
    },
    {
      key: 'stage',
      header: 'Stage',
      sortValue: (d) => d.stage,
      accessor: (d) => <StatusBadge status={d.stage} />,
    },
  ];

  const lotColumns: ColumnDef<ProductLot>[] = [
    {
      key: 'lot',
      header: 'Lot / Bin',
      sortValue: (l) => l.lotNumber,
      accessor: (l) => (
        <div>
          <div className="font-mono font-semibold text-royal-700 dark:text-royal-400">{l.lotNumber}</div>
          <div className="text-[11px] text-slate-400">Bin {l.warehouseBin}</div>
        </div>
      ),
    },
    {
      key: 'sku',
      header: 'Product SKU',
      sortValue: (l) => data.products.find((p) => p.id === l.productId)?.name || '',
      accessor: (l) => {
        const p = data.products.find((x) => x.id === l.productId);
        return (
          <div className="text-xs">
            <div className="font-medium text-slate-900 dark:text-white">{p?.name || 'SKU'}</div>
            <div className="text-slate-500">{p?.sku}</div>
          </div>
        );
      },
    },
    { key: 'rec', header: 'Recorded', align: 'right', sortValue: (l) => l.recordedPieces, accessor: (l) => <span className="text-xs">{l.recordedPieces}</span> },
    { key: 'res', header: 'Reserved', align: 'right', sortValue: (l) => l.reservedPieces, accessor: (l) => <span className="text-xs font-medium text-indigo-600">{l.reservedPieces}</span> },
    { key: 'dsp', header: 'Dispatched', align: 'right', sortValue: (l) => l.dispatchedPieces, accessor: (l) => <span className="text-xs text-sky-600">{l.dispatchedPieces}</span> },
    { key: 'ret', header: 'Ret. OK', align: 'right', sortValue: (l) => l.returnedSaleablePieces, accessor: (l) => <span className="text-xs text-emerald-600">{l.returnedSaleablePieces}</span> },
    { key: 'hd', header: 'Held/Dmg', align: 'right', sortValue: (l) => l.heldPieces + l.damagedPieces, accessor: (l) => <span className="text-xs text-amber-600">{l.heldPieces} / {l.damagedPieces}</span> },
    {
      key: 'avail',
      header: 'Available',
      align: 'right',
      sortValue: (l) => getLotAvailablePieces(l),
      accessor: (l) => <span className="text-xs font-bold text-slate-900 dark:text-white">{getLotAvailablePieces(l)}</span>,
    },
    {
      key: 'exp',
      header: 'Expiry',
      sortValue: (l) => l.expiryDate,
      accessor: (l) => <span className="text-xs text-slate-500">{formatDateShort(l.expiryDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (l) => l.status,
      accessor: (l) => <StatusBadge status={l.status} />,
    },
  ];

  const approvedWaiting = data.orders.filter((o) => o.stage === 'Approved');

  return (
    <div className="space-y-4">
      <PageHeader
        title="Warehouse & Delivery"
        subtitle="Picking lists, route manifests, delivery confirmation, saleable/damaged returns, and lot reconciliation."
        actions={
          perms.canExport ? (
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() =>
                exportToCSV(
                  tab === 'dispatches' ? 'leo-dispatches.csv' : 'leo-lot-stock.csv',
                  tab === 'dispatches'
                    ? filteredDispatches.map((d) => ({
                        Ref: d.refCode,
                        Manifest: d.routeManifestNo,
                        Vehicle: d.vehicleLabel,
                        Shipped: d.totalShippedPieces,
                        Delivered: d.totalDeliveredPieces,
                        Stage: d.stage,
                      }))
                    : data.lots.map((l) => ({
                        Lot: l.lotNumber,
                        SKU: data.products.find((p) => p.id === l.productId)?.sku || '',
                        Recorded: l.recordedPieces,
                        Reserved: l.reservedPieces,
                        Dispatched: l.dispatchedPieces,
                        Held: l.heldPieces,
                        Damaged: l.damagedPieces,
                        Available: getLotAvailablePieces(l),
                        Expiry: l.expiryDate,
                      }))
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          ) : undefined
        }
      />

      {approvedWaiting.length > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-2 border-royal-200 bg-royal-50/60 px-4 py-3 text-xs dark:border-royal-900 dark:bg-royal-950/30">
          <div className="flex items-center gap-2 text-royal-900 dark:text-royal-200">
            <PackageCheck className="h-4 w-4 text-royal-700 dark:text-citrus-400" />
            <span><strong>{approvedWaiting.length} approved order(s)</strong> ready for lot allocation & picking: {approvedWaiting.map((o) => o.refCode).join(', ')}</span>
          </div>
          <button type="button" onClick={() => navigate(`/orders/${approvedWaiting[0].id}`)} className="btn-primary py-1 text-xs">
            Allocate {approvedWaiting[0].refCode} →
          </button>
        </div>
      )}

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('dispatches')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold ${
            tab === 'dispatches' ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
          }`}
        >
          <Truck className="h-3.5 w-3.5" /> Route Manifests ({data.dispatches.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold ${
            tab === 'stock' ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
          }`}
        >
          <Boxes className="h-3.5 w-3.5" /> Lot Stock Reconciliation ({data.lots.length})
        </button>
      </div>

      {tab === 'dispatches' ? (
        <DataTable
          data={filteredDispatches}
          columns={dispatchColumns}
          searchPlaceholder="Search manifest, dispatch ref, vehicle..."
          searchFn={(d, q) =>
            d.refCode.toLowerCase().includes(q) ||
            d.routeManifestNo.toLowerCase().includes(q) ||
            d.vehicleLabel.toLowerCase().includes(q)
          }
          onRowClick={(d) => navigate(`/warehouse/${d.id}`)}
          filterBar={
            <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Stages</option>
              <option value="Picking">Picking</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Partially Delivered">Partially Delivered</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          }
        />
      ) : (
        <DataTable
          data={data.lots}
          columns={lotColumns}
          searchPlaceholder="Search lot #, bin, SKU..."
          searchFn={(l, q) => {
            const p = data.products.find((x) => x.id === l.productId);
            return (
              l.lotNumber.toLowerCase().includes(q) ||
              l.warehouseBin.toLowerCase().includes(q) ||
              Boolean(p?.sku.toLowerCase().includes(q) || p?.name.toLowerCase().includes(q))
            );
          }}
        />
      )}
    </div>
  );
}
