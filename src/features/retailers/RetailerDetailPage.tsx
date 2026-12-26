import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatDateShort,
  formatINR,
  getRetailerCreditSummary,
} from '../../lib/rules';
import { PageHeader, StatusBadge } from '../../components/ui/common';

export function RetailerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, activeRole, toggleRetailerCreditHold, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];

  const retailer = data.retailers.find((r) => r.id === id);
  if (!retailer) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-500">Retailer not found.</p>
        <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => navigate('/retailers')}>
          Back to Retailers
        </button>
      </div>
    );
  }

  const route = data.routes.find((r) => r.id === retailer.routeId);
  const credit = getRetailerCreditSummary(retailer, data.invoices, data.orders, data.settings.creditWarningThresholdPct);
  const orders = data.orders.filter((o) => o.retailerId === retailer.id);
  const invoices = data.invoices.filter((i) => i.retailerId === retailer.id);
  const payments = data.payments.filter((p) => p.retailerId === retailer.id);
  const claims = data.claims.filter((c) => c.retailerId === retailer.id);

  const cur = data.settings.currencySymbol;
  const pct = Math.min(100, Math.max(0, credit.utilizationPct));

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => navigate('/retailers')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-royal-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Retailer & Route Registry
      </button>

      <PageHeader
        title={retailer.name}
        subtitle={`${retailer.refCode} · ${retailer.channel} · ${route?.code} (${route?.name}) · Visit ${retailer.visitDay}`}
        badge={<StatusBadge status={retailer.status} />}
        actions={
          <>
            {perms.canApproveOrders && (
              <button
                type="button"
                className={retailer.status === 'Credit Hold' ? 'btn-citrus text-xs' : 'btn-danger text-xs'}
                onClick={() => {
                  const hold = retailer.status !== 'Credit Hold';
                  toggleRetailerCreditHold(retailer.id, hold, hold ? 'Manual credit hold placed.' : 'Released after review.');
                  addToast({ title: hold ? 'Credit hold placed' : 'Credit hold released', type: hold ? 'warning' : 'success' });
                }}
              >
                {retailer.status === 'Credit Hold' ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                {retailer.status === 'Credit Hold' ? 'Release Credit Hold' : 'Place Credit Hold'}
              </button>
            )}
            <button type="button" className="btn-primary text-xs" onClick={() => navigate(`/orders?new=1&retailer=${retailer.id}`)}>
              <Plus className="h-3.5 w-3.5" /> New Order
            </button>
          </>
        }
      />

      {/* Credit Utilization Meter */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Live Credit Exposure & Ledger Summary</h3>
            <p className="text-xs text-slate-500">Derived from opening balance, open invoices and pending un-invoiced orders.</p>
          </div>
          <StatusBadge status={credit.status} />
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${
              credit.status === 'Blocked' ? 'bg-rose-500' : credit.status === 'Warning' ? 'bg-amber-500' : 'bg-citrus-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
          <div><div className="text-slate-500">Credit Limit</div><div className="text-sm font-bold">{formatINR(credit.creditLimit, cur)}</div></div>
          <div><div className="text-slate-500">Open Invoices</div><div className="text-sm font-bold">{formatINR(credit.openInvoiceAmount, cur)}</div></div>
          <div><div className="text-slate-500">Pending Orders</div><div className="text-sm font-bold">{formatINR(credit.pendingOrderAmount, cur)}</div></div>
          <div><div className="text-slate-500">Overdue</div><div className="text-sm font-bold text-rose-600">{formatINR(credit.overdueAmount, cur)}</div></div>
          <div><div className="text-slate-500">Available Credit</div><div className="text-sm font-bold text-emerald-600">{formatINR(credit.availableCredit, cur)}</div></div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Outlet Profile</h3>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between"><dt className="text-slate-500">Owner</dt><dd className="font-medium">{retailer.ownerName}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Contact</dt><dd className="font-medium">{retailer.contact}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Area</dt><dd className="font-medium">{retailer.areaLabel} ({retailer.areaSqFt} sq.ft)</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Address Label</dt><dd className="font-medium">{retailer.addressLabel}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Sales Rep</dt><dd className="font-medium">{retailer.salesRepName}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Payment Terms</dt><dd className="font-medium">{retailer.paymentTermsLabel}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">GSTIN (Demo)</dt><dd className="font-mono text-[11px]">{retailer.gstLabel}</dd></div>
          </dl>
          <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{retailer.fullAddress}</p>
        </div>

        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Invoices & Ledger ({invoices.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
                <tr>
                  <th className="px-3.5 py-2">Invoice</th>
                  <th className="px-3.5 py-2">Date</th>
                  <th className="px-3.5 py-2">Due</th>
                  <th className="px-3.5 py-2 text-right">Net</th>
                  <th className="px-3.5 py-2 text-right">Paid/CN</th>
                  <th className="px-3.5 py-2 text-right">Balance</th>
                  <th className="px-3.5 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoices.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No invoices posted yet.</td></tr>
                ) : (
                  invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="px-3.5 py-2 font-semibold text-royal-700 dark:text-royal-400">{i.refCode}</td>
                      <td className="px-3.5 py-2">{formatDateShort(i.invoiceDate)}</td>
                      <td className="px-3.5 py-2">{formatDateShort(i.dueDate)}</td>
                      <td className="px-3.5 py-2 text-right">{formatINR(i.netAmount, cur)}</td>
                      <td className="px-3.5 py-2 text-right text-emerald-600">{formatINR(i.paidAmount + i.creditNoteAmount, cur)}</td>
                      <td className="px-3.5 py-2 text-right font-semibold">{formatINR(i.outstandingAmount, cur)}</td>
                      <td className="px-3.5 py-2"><StatusBadge status={i.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Sales Orders ({orders.length})</h3>
          <div className="space-y-2">
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500">No orders recorded.</p>
            ) : (
              orders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => navigate(`/orders/${o.id}`)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div>
                    <div className="font-semibold text-royal-700 dark:text-royal-400">{o.refCode}</div>
                    <div className="text-slate-500">{formatDateShort(o.visitDate)} · {formatINR(o.grandTotal, cur)}</div>
                  </div>
                  <StatusBadge status={o.stage} />
                </button>
              ))
            )}
          </div>
        </div>

        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Payments ({payments.length}) & Claims ({claims.length})</h3>
          <div className="space-y-2 text-xs">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg bg-emerald-50/50 px-3 py-2 dark:bg-emerald-950/20">
                <div>
                  <span className="font-semibold">{p.refCode}</span> · {p.method}
                  <div className="text-[10px] text-slate-500">{formatDateShort(p.receivedDate)} · {p.referenceNote}</div>
                </div>
                <strong className="text-emerald-700 dark:text-emerald-300">{formatINR(p.amount, cur)}</strong>
              </div>
            ))}
            {claims.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg bg-amber-50/50 px-3 py-2 dark:bg-amber-950/20">
                <div>
                  <span className="font-semibold">{c.refCode}</span> · {c.claimType}
                  <div className="text-[10px] text-slate-500">{c.shortageDamageNote}</div>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
