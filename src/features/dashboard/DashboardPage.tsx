import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Package,
  Plus,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  formatDateShort,
  formatINR,
  formatINRCompact,
  getProductStockSummary,
  getRetailerCreditSummary,
} from '../../lib/rules';
import { KpiCard, PageHeader, StatusBadge } from '../../components/ui/common';
import { VisitDay } from '../../types/domain';

const STAGE_COLORS: Record<string, string> = {
  Draft: '#94a3b8',
  'Pending Approval': '#f59e0b',
  Approved: '#3b82f6',
  'Backorder Hold': '#e11d48',
  Allocated: '#6366f1',
  Dispatched: '#0ea5e9',
  Delivered: '#10b981',
  Cancelled: '#64748b',
  Reversed: '#f43f5e',
};

const WEEK_DAYS: VisitDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DashboardPage() {
  const data = useDistributionStore((s) => s.data);
  const navigate = useNavigate();
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');

  const todayDayIdx = new Date().getDay(); // 0=Sun..6=Sat
  const defaultVisitDay: VisitDay = todayDayIdx === 0 ? 'Mon' : WEEK_DAYS[Math.min(5, todayDayIdx - 1)];

  const filteredOrders = useMemo(
    () => (selectedRouteId === 'all' ? data.orders : data.orders.filter((o) => o.routeId === selectedRouteId)),
    [data.orders, selectedRouteId]
  );

  const filteredInvoices = useMemo(
    () => (selectedRouteId === 'all' ? data.invoices : data.invoices.filter((i) => i.routeId === selectedRouteId)),
    [data.invoices, selectedRouteId]
  );

  const filteredDispatches = useMemo(
    () => (selectedRouteId === 'all' ? data.dispatches : data.dispatches.filter((d) => d.routeId === selectedRouteId)),
    [data.dispatches, selectedRouteId]
  );

  const metrics = useMemo(() => {
    const activeOrders = filteredOrders.filter((o) => !['Cancelled', 'Reversed'].includes(o.stage));
    const totalOrderValue = activeOrders.reduce((s, o) => s + o.grandTotal, 0);

    const activeRetailers = data.retailers.filter(
      (r) => r.status !== 'Archived' && (selectedRouteId === 'all' || r.routeId === selectedRouteId)
    );
    const totalCreditLimit = activeRetailers.reduce((s, r) => s + r.creditLimit, 0);
    const totalExposure = activeRetailers.reduce(
      (s, r) => s + getRetailerCreditSummary(r, data.invoices, data.orders, data.settings.creditWarningThresholdPct).totalExposure,
      0
    );
    const heldRetailers = activeRetailers.filter((r) => r.status === 'Credit Hold').length;

    const schemesUsed = data.schemes.reduce((s, sc) => s + sc.redemptionsUsed, 0);
    const activeSchemes = data.schemes.filter((sc) => sc.status === 'Active').length;

    const stockSummaries = data.products
      .filter((p) => p.status === 'Active')
      .map((p) => ({ p, sum: getProductStockSummary(p.id, data.lots, p.reorderLevelPieces) }));
    const lowStockCount = stockSummaries.filter((x) => x.sum.isLowStock).length;
    const nearExpiryCount = data.lots.filter((l) => l.status === 'Near Expiry').length;

    const totalShipped = filteredDispatches.filter((d) => ['Dispatched', 'Partially Delivered', 'Delivered'].includes(d.stage)).length;
    const deliveredCount = filteredDispatches.filter((d) => ['Delivered', 'Partially Delivered'].includes(d.stage)).length;
    const deliveryRate = totalShipped > 0 ? Math.round((deliveredCount / totalShipped) * 100) : 0;

    const collectedTotal = filteredInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstandingTotal = filteredInvoices.filter((i) => i.status !== 'Reversed').reduce((s, i) => s + i.outstandingAmount, 0);
    const overdueCount = filteredInvoices.filter((i) => i.status === 'Overdue').length;

    return {
      orderCount: activeOrders.length,
      totalOrderValue,
      totalCreditLimit,
      totalExposure,
      heldRetailers,
      schemesUsed,
      activeSchemes,
      lowStockCount,
      nearExpiryCount,
      totalSkus: stockSummaries.length,
      deliveredCount,
      totalShipped,
      deliveryRate,
      collectedTotal,
      outstandingTotal,
      overdueCount,
    };
  }, [data, filteredOrders, filteredInvoices, filteredDispatches, selectedRouteId]);

  const routeChartData = useMemo(() => {
    return data.routes
      .filter((r) => r.status === 'Active')
      .map((r) => {
        const ordersForRoute = data.orders.filter((o) => o.routeId === r.id && !['Cancelled', 'Reversed'].includes(o.stage));
        const invForRoute = data.invoices.filter((i) => i.routeId === r.id && i.status !== 'Reversed');
        return {
          routeId: r.id,
          name: r.code.replace('RT-', ''),
          fullName: r.name,
          ordersValue: Math.round(ordersForRoute.reduce((s, o) => s + o.grandTotal, 0)),
          collected: Math.round(invForRoute.reduce((s, i) => s + i.paidAmount, 0)),
          outstanding: Math.round(invForRoute.reduce((s, i) => s + i.outstandingAmount, 0)),
        };
      });
  }, [data.routes, data.orders, data.invoices]);

  const stagePieData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of filteredOrders) {
      counts.set(o.stage, (counts.get(o.stage) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  const approvalQueue = useMemo(
    () =>
      filteredOrders
        .filter((o) => ['Pending Approval', 'Backorder Hold'].includes(o.stage))
        .slice(0, 6),
    [filteredOrders]
  );

  const todayVisits = useMemo(
    () =>
      data.retailers
        .filter((r) => r.status !== 'Archived' && r.visitDay === defaultVisitDay && (selectedRouteId === 'all' || r.routeId === selectedRouteId))
        .slice(0, 6),
    [data.retailers, defaultVisitDay, selectedRouteId]
  );

  const currency = data.settings.currencySymbol;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Route & Sales Order Cockpit"
        subtitle={`${data.settings.companyName} · ${data.settings.branchName} · Live derived operational metrics`}
        badge={
          <span className="inline-flex items-center gap-1 rounded-full bg-citrus-100 px-2.5 py-0.5 text-[11px] font-semibold text-citrus-800 dark:bg-citrus-900/50 dark:text-citrus-200">
            <Calendar className="h-3 w-3" /> {defaultVisitDay} Beat Schedule
          </span>
        }
        actions={
          <>
            <select
              value={selectedRouteId}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="input-field w-auto py-1.5 text-xs font-medium"
              aria-label="Filter dashboard by route"
            >
              <option value="all">All Routes ({data.routes.length})</option>
              {data.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn-primary py-1.5 text-xs" onClick={() => navigate('/orders?new=1')}>
              <Plus className="h-3.5 w-3.5" /> New Field Order
            </button>
          </>
        }
      />

      {/* 6 Industry KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Orders Value"
          value={formatINRCompact(metrics.totalOrderValue, currency)}
          subtext={`${metrics.orderCount} active orders`}
          icon={<ClipboardList className="h-4 w-4" />}
          accent="royal"
          onClick={() => navigate('/orders')}
        />
        <KpiCard
          label="Retailer Credit"
          value={formatINRCompact(metrics.totalExposure, currency)}
          subtext={`of ${formatINRCompact(metrics.totalCreditLimit, currency)} · ${metrics.heldRetailers} held`}
          icon={<Store className="h-4 w-4" />}
          accent={metrics.heldRetailers > 0 ? 'rose' : 'sky'}
          onClick={() => navigate('/retailers')}
        />
        <KpiCard
          label="Schemes Used"
          value={metrics.schemesUsed}
          subtext={`${metrics.activeSchemes} active promos`}
          icon={<Tag className="h-4 w-4" />}
          accent="citrus"
          onClick={() => navigate('/schemes')}
        />
        <KpiCard
          label="Stock Coverage"
          value={`${metrics.totalSkus - metrics.lowStockCount}/${metrics.totalSkus}`}
          subtext={`${metrics.lowStockCount} low · ${metrics.nearExpiryCount} near exp.`}
          icon={<Package className="h-4 w-4" />}
          accent={metrics.lowStockCount > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/catalogue')}
        />
        <KpiCard
          label="Delivery Done"
          value={`${metrics.deliveryRate}%`}
          subtext={`${metrics.deliveredCount}/${metrics.totalShipped} dispatched`}
          icon={<Truck className="h-4 w-4" />}
          accent="emerald"
          onClick={() => navigate('/warehouse')}
        />
        <KpiCard
          label="Collections"
          value={formatINRCompact(metrics.collectedTotal, currency)}
          subtext={`${formatINRCompact(metrics.outstandingTotal, currency)} due (${metrics.overdueCount} overdue)`}
          icon={<CreditCard className="h-4 w-4" />}
          accent={metrics.overdueCount > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/collections')}
        />
      </div>

      {/* Quick Workflow Bar */}
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quick Journey:</span>
        <button type="button" onClick={() => navigate('/retailers')} className="btn-secondary py-1 text-xs">
          1. Retailers & Routes
        </button>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <button type="button" onClick={() => navigate('/orders?new=1')} className="btn-citrus py-1 text-xs">
          2. Create Order Cart
        </button>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <button type="button" onClick={() => navigate('/schemes')} className="btn-secondary py-1 text-xs">
          3. Test Schemes
        </button>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <button type="button" onClick={() => navigate('/warehouse')} className="btn-secondary py-1 text-xs">
          4. Allocate & Dispatch
        </button>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <button type="button" onClick={() => navigate('/collections')} className="btn-secondary py-1 text-xs">
          5. Collect & Claims
        </button>
      </div>

      {/* Priority Working Queue + Route Visits */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Approval & Credit Hold Queue */}
        <div className="card flex flex-col lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Action Queue: Approvals & Credit Holds ({approvalQueue.length})
              </h2>
            </div>
            <button type="button" onClick={() => navigate('/orders')} className="text-xs font-medium text-royal-600 hover:underline dark:text-royal-400">
              View All Orders →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {approvalQueue.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-xs text-slate-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> All pending orders and credit holds are cleared.
              </div>
            ) : (
              approvalQueue.map((ord) => {
                const ret = data.retailers.find((r) => r.id === ord.retailerId);
                const rt = data.routes.find((r) => r.id === ord.routeId);
                return (
                  <div
                    key={ord.id}
                    onClick={() => navigate(`/orders/${ord.id}`)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 transition hover:bg-royal-50/40 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-royal-700 dark:text-royal-400">{ord.refCode}</span>
                        <StatusBadge status={ord.stage} />
                        <StatusBadge status={ord.creditStatus} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                        {ret?.name || 'Retailer'} · {rt?.code} · Visit {formatDateShort(ord.visitDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{formatINR(ord.grandTotal, currency)}</p>
                      <p className="text-[11px] text-slate-500">{ord.items.length} SKU lines</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Today's Beat Visits */}
        <div className="card flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Scheduled Visits ({defaultVisitDay})
            </h2>
            <button type="button" onClick={() => navigate('/retailers?tab=schedule')} className="text-xs font-medium text-royal-600 hover:underline dark:text-royal-400">
              Full Matrix →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {todayVisits.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-500">No retailers scheduled for {defaultVisitDay} on this filter.</p>
            ) : (
              todayVisits.map((ret) => {
                const rt = data.routes.find((r) => r.id === ret.routeId);
                return (
                  <div
                    key={ret.id}
                    onClick={() => navigate(`/retailers/${ret.id}`)}
                    className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{ret.name}</p>
                      <p className="truncate text-xs text-slate-500">{rt?.code} · {ret.areaLabel} · {ret.salesRepName}</p>
                    </div>
                    <StatusBadge status={ret.status} />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="card p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Orders Value by Route</h3>
            <span className="text-[11px] text-slate-400">Click bar to filter</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeChartData} onClick={(e) => {
                const payload = e?.activePayload?.[0]?.payload as { routeId?: string } | undefined;
                if (payload?.routeId) setSelectedRouteId((cur) => (cur === payload.routeId ? 'all' : payload.routeId!));
              }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [formatINR(v, currency), 'Orders Value']} />
                <Bar dataKey="ordersValue" fill="#1d4ed8" radius={[6, 6, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-4 lg:col-span-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Collections vs Outstanding</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v, currency)} />
                <Bar dataKey="collected" name="Collected" fill="#84cc16" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outstanding" name="Outstanding" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-4 lg:col-span-3">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Order Pipeline</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stagePieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                  onClick={() => navigate('/orders')}
                >
                  {stagePieData.map((entry) => (
                    <Cell key={entry.name} fill={STAGE_COLORS[entry.name] || '#64748b'} className="cursor-pointer" />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
            {stagePieData.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: STAGE_COLORS[s.name] || '#64748b' }} />
                {s.name} ({s.value})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Operational Activity</h2>
          <button type="button" onClick={() => navigate('/settings?tab=activity')} className="text-xs font-medium text-royal-600 hover:underline dark:text-royal-400">
            Full Audit Log →
          </button>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.activities.slice(0, 6).map((act) => (
            <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="font-semibold text-slate-900 dark:text-white">{act.action}</span>
                {act.entityRef && <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{act.entityRef}</span>}
                <span className="ml-2 text-slate-600 dark:text-slate-300">{act.summary}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {act.actorName} · {new Date(act.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
