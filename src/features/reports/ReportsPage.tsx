import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatINR,
  getAgeingBucket,
  getProductStockSummary,
  getRetailerCreditSummary,
} from '../../lib/rules';
import { exportToCSV, exportToExcel } from '../../lib/export';
import { PageHeader } from '../../components/ui/common';

type ReportTab = 'routes' | 'credit' | 'stock' | 'schemes';

export function ReportsPage() {
  const { data, activeRole } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const cur = data.settings.currencySymbol;

  const [tab, setTab] = useState<ReportTab>('routes');
  const [routeFilter, setRouteFilter] = useState('all');

  const routeRows = useMemo(() => {
    return data.routes
      .filter((r) => routeFilter === 'all' || r.id === routeFilter)
      .map((r) => {
        const orders = data.orders.filter((o) => o.routeId === r.id && !['Cancelled', 'Reversed'].includes(o.stage));
        const invs = data.invoices.filter((i) => i.routeId === r.id && i.status !== 'Reversed');
        const disps = data.dispatches.filter((d) => d.routeId === r.id);
        return {
          RouteCode: r.code,
          RouteName: r.name,
          SalesRep: r.salesRepName,
          Orders: orders.length,
          OrderValue: Math.round(orders.reduce((s, o) => s + o.grandTotal, 0) * 100) / 100,
          Dispatched: disps.filter((d) => ['Dispatched', 'Partially Delivered', 'Delivered'].includes(d.stage)).length,
          Delivered: disps.filter((d) => ['Delivered', 'Partially Delivered'].includes(d.stage)).length,
          Collected: Math.round(invs.reduce((s, i) => s + i.paidAmount, 0) * 100) / 100,
          Outstanding: Math.round(invs.reduce((s, i) => s + i.outstandingAmount, 0) * 100) / 100,
        };
      });
  }, [data, routeFilter]);

  const creditRows = useMemo(() => {
    return data.retailers
      .filter((r) => r.status !== 'Archived' && (routeFilter === 'all' || r.routeId === routeFilter))
      .map((r) => {
        const cs = getRetailerCreditSummary(r, data.invoices, data.orders, data.settings.creditWarningThresholdPct);
        const overdueInvs = data.invoices.filter((i) => i.retailerId === r.id && i.status === 'Overdue');
        const maxBucket = overdueInvs.length > 0 ? getAgeingBucket(overdueInvs[0].dueDate) : 'Current';
        return {
          Retailer: r.name,
          Route: data.routes.find((rt) => rt.id === r.routeId)?.code || '',
          Channel: r.channel,
          CreditLimit: r.creditLimit,
          Exposure: cs.totalExposure,
          Available: cs.availableCredit,
          Overdue: cs.overdueAmount,
          Ageing: maxBucket,
          Status: cs.status,
        };
      });
  }, [data, routeFilter]);

  const stockRows = useMemo(() => {
    return data.products
      .filter((p) => p.status === 'Active')
      .map((p) => {
        const st = getProductStockSummary(p.id, data.lots, p.reorderLevelPieces);
        return {
          SKU: p.sku,
          Product: p.name,
          Category: p.category,
          Recorded: st.recordedPieces,
          Reserved: st.reservedPieces,
          Dispatched: st.dispatchedPieces,
          Available: st.availablePieces,
          Damaged: st.damagedPieces,
          ReorderLevel: p.reorderLevelPieces,
          Health: st.isLowStock ? 'Low Stock' : 'Healthy',
        };
      });
  }, [data]);

  const schemeRows = useMemo(() => {
    return data.schemes.map((s) => ({
      RefCode: s.refCode,
      SchemeName: s.name,
      Type: s.schemeType,
      Status: s.status,
      RedemptionsUsed: s.redemptionsUsed,
      Cap: s.maxRedemptions || 'Unlimited',
      UtilizationPct: s.maxRedemptions > 0 ? Math.round((s.redemptionsUsed / s.maxRedemptions) * 100) : 0,
    }));
  }, [data.schemes]);

  const activeRows =
    tab === 'routes' ? routeRows : tab === 'credit' ? creditRows : tab === 'stock' ? stockRows : schemeRows;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Real-time calculations computed directly from persisted orders, lots, invoices, and collections."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <select value={routeFilter} onChange={(e) => setRouteFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Routes</option>
              {data.routes.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
            </select>
            {perms.canExport && (
              <>
                <button type="button" className="btn-secondary text-xs" onClick={() => exportToCSV(`leo-report-${tab}.csv`, activeRows)}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => exportToExcel(`leo-report-${tab}.xlsx`, tab, activeRows)}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            <button type="button" className="btn-primary text-xs" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { key: 'routes', label: 'Route Performance' },
          { key: 'credit', label: 'Retailer Credit & Ageing' },
          { key: 'stock', label: 'Stock Coverage' },
          { key: 'schemes', label: 'Scheme Utilisation' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as ReportTab)}
            className={`border-b-2 px-3.5 py-2 text-xs font-semibold ${
              tab === t.key ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Chart */}
      <div className="card p-4">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {tab === 'routes' ? (
              <BarChart data={routeRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="RouteCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => formatINR(v, cur)} />
                <Legend />
                <Bar dataKey="OrderValue" name="Order Value" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Collected" name="Collected" fill="#84cc16" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Outstanding" name="Outstanding" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : tab === 'credit' ? (
              <BarChart data={creditRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="Retailer" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={55} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => formatINR(v, cur)} />
                <Legend />
                <Bar dataKey="CreditLimit" name="Limit" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Exposure" name="Exposure" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Overdue" name="Overdue" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : tab === 'stock' ? (
              <BarChart data={stockRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="SKU" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={55} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Available" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Reserved" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ReorderLevel" name="Reorder Level" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart data={schemeRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="RefCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="RedemptionsUsed" name="Redemptions Used" fill="#84cc16" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Underlying Data Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
              <tr>
                {activeRows.length > 0 && Object.keys(activeRows[0]).map((k) => (
                  <th key={k} className="px-3.5 py-2.5">{k}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeRows.map((row, idx) => (
                <tr key={idx}>
                  {Object.entries(row).map(([k, val]) => (
                    <td key={k} className="px-3.5 py-2 whitespace-nowrap">
                      {typeof val === 'number' && /Value|Amount|Limit|Exposure|Available|Overdue|Collected|Outstanding/.test(k) && tab !== 'stock'
                        ? formatINR(val, cur)
                        : String(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
