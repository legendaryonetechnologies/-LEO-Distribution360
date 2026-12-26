import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import { formatDateShort, formatINR } from '../../lib/rules';
import { PageHeader, StatusBadge } from '../../components/ui/common';

export function SchemeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const data = useDistributionStore((s) => s.data);
  const scheme = data.schemes.find((s) => s.id === id);

  if (!scheme) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Scheme not found.</p>
        <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => navigate('/schemes')}>Back to Schemes</button>
      </div>
    );
  }

  const appliedOrders = data.orders.filter((o) =>
    o.items.some((line) => line.appliedSchemeId === scheme.id)
  );

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => navigate('/schemes')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-royal-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Trade Schemes
      </button>

      <PageHeader
        title={scheme.name}
        subtitle={`${scheme.refCode} · ${scheme.schemeType} · ${scheme.stackingRule}`}
        badge={<StatusBadge status={scheme.status} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Scheme Rules</h3>
          <p className="mb-3 text-xs text-slate-600 dark:text-slate-300">{scheme.description}</p>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between"><dt className="text-slate-500">Min Quantity</dt><dd className="font-semibold">{scheme.minQtyPieces} pcs</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Benefit</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-300">{scheme.schemeType === 'Free Quantity' ? `${scheme.freeQtyPieces} pcs Free` : scheme.schemeType === 'Percentage Discount' ? `${scheme.discountPct}% Off` : formatINR(scheme.flatDiscountAmount)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Valid From</dt><dd>{formatDateShort(scheme.startDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Valid To</dt><dd>{formatDateShort(scheme.endDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Redemptions</dt><dd className="font-semibold">{scheme.redemptionsUsed} / {scheme.maxRedemptions || '∞'}</dd></div>
          </dl>
        </div>

        <div className="card p-4 lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Orders Using This Scheme ({appliedOrders.length})</h3>
          {appliedOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders have applied this scheme yet.</p>
          ) : (
            <div className="space-y-2">
              {appliedOrders.map((o) => {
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
    </div>
  );
}
