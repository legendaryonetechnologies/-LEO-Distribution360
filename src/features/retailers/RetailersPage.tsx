import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Download,
  Edit3,
  Eye,
  MapPin,
  Plus,
  Store,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatINR,
  getRetailerCreditSummary,
} from '../../lib/rules';
import { exportToCSV } from '../../lib/export';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';
import { Retailer, RetailerChannel, VisitDay } from '../../types/domain';

const CHANNELS: RetailerChannel[] = ['General Trade', 'Modern Trade', 'Kirana', 'Supermarket', 'HoReCa', 'Pharmacy'];
const VISIT_DAYS: VisitDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function RetailersPage() {
  const { data, activeRole, saveRetailer, saveRoute, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'list' | 'routes' | 'schedule'>(
    params.get('tab') === 'schedule' ? 'schedule' : params.get('tab') === 'routes' ? 'routes' : 'list'
  );
  const [routeFilter, setRouteFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Retailer modal
  const [retModal, setRetModal] = useState(false);
  const [editingRet, setEditingRet] = useState<Retailer | null>(null);
  const [rName, setRName] = useState('');
  const [rOwner, setROwner] = useState('');
  const [rChannel, setRChannel] = useState<RetailerChannel>('Kirana');
  const [rAreaLabel, setRAreaLabel] = useState('');
  const [rAreaSqFt, setRAreaSqFt] = useState(500);
  const [rAddressLabel, setRAddressLabel] = useState(data.settings.addressLabels[0] || 'Main Bazaar');
  const [rFullAddress, setRFullAddress] = useState('');
  const [rContact, setRContact] = useState('+91 98421 ');
  const [rRouteId, setRRouteId] = useState(data.routes[0]?.id || '');
  const [rVisitDay, setRVisitDay] = useState<VisitDay>('Mon');
  const [rCreditLimit, setRCreditLimit] = useState(40000);
  const [rTermsDays, setRTermsDays] = useState(14);
  const [retError, setRetError] = useState('');

  // Route modal
  const [routeModal, setRouteModal] = useState(false);
  const [rtCode, setRtCode] = useState('');
  const [rtName, setRtName] = useState('');
  const [rtTerritory, setRtTerritory] = useState('');
  const [rtVehicle, setRtVehicle] = useState('TN-58-DEMO-109');
  const [rtRepId, setRtRepId] = useState(data.staff.find((s) => s.role === 'salesperson')?.id || data.staff[0]?.id || '');
  const [rtDays, setRtDays] = useState<VisitDay[]>(['Mon', 'Thu']);
  const [rtError, setRtError] = useState('');

  const openNewRetailer = () => {
    setEditingRet(null);
    setRName('');
    setROwner('');
    setRChannel('General Trade');
    setRAreaLabel('');
    setRAreaSqFt(600);
    setRAddressLabel(data.settings.addressLabels[0] || 'Main Bazaar');
    setRFullAddress('');
    setRContact('+91 98421 ');
    setRRouteId(data.routes[0]?.id || '');
    setRVisitDay('Mon');
    setRCreditLimit(40000);
    setRTermsDays(14);
    setRetError('');
    setRetModal(true);
  };

  const openEditRetailer = (r: Retailer) => {
    setEditingRet(r);
    setRName(r.name);
    setROwner(r.ownerName);
    setRChannel(r.channel);
    setRAreaLabel(r.areaLabel);
    setRAreaSqFt(r.areaSqFt);
    setRAddressLabel(r.addressLabel);
    setRFullAddress(r.fullAddress);
    setRContact(r.contact);
    setRRouteId(r.routeId);
    setRVisitDay(r.visitDay);
    setRCreditLimit(r.creditLimit);
    setRTermsDays(r.paymentTermsDays);
    setRetError('');
    setRetModal(true);
  };

  const handleSaveRetailer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim() || !rAreaLabel.trim() || !rContact.trim()) {
      setRetError('Retailer name, area and contact number are required.');
      return;
    }
    const route = data.routes.find((rt) => rt.id === rRouteId);
    const res = saveRetailer({
      id: editingRet?.id,
      refCode: editingRet?.refCode,
      name: rName,
      ownerName: rOwner || 'Owner',
      channel: rChannel,
      areaLabel: rAreaLabel,
      areaSqFt: Number(rAreaSqFt),
      addressLabel: rAddressLabel,
      fullAddress: rFullAddress || rAreaLabel,
      contact: rContact,
      gstLabel: editingRet?.gstLabel || 'Unregistered',
      routeId: rRouteId,
      visitDay: rVisitDay,
      salesRepId: route?.salesRepId || 'stf-3',
      salesRepName: route?.salesRepName || 'Karthik Raj M.',
      creditLimit: Number(rCreditLimit),
      paymentTermsDays: Number(rTermsDays),
      paymentTermsLabel: `Net ${rTermsDays} Days`,
      openingBalance: editingRet?.openingBalance || 0,
      active: editingRet?.active ?? true,
      status: editingRet?.status || 'Active',
    });
    if (!res.ok) {
      setRetError(res.error || 'Failed to save retailer.');
      return;
    }
    addToast({ title: editingRet ? 'Retailer updated' : 'Retailer added', message: `${rName} mapped to ${route?.code}.`, type: 'success' });
    setRetModal(false);
  };

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtCode.trim() || !rtName.trim() || rtDays.length === 0) {
      setRtError('Route code, name and at least one visit day are required.');
      return;
    }
    const rep = data.staff.find((s) => s.id === rtRepId);
    const res = saveRoute({
      code: rtCode.toUpperCase(),
      name: rtName,
      territory: rtTerritory || rtName,
      visitDays: rtDays,
      salesRepId: rtRepId,
      salesRepName: rep?.name || 'Sales Rep',
      vehicleLabel: rtVehicle,
      targetMonthlyOrders: 30,
      status: 'Active',
    });
    if (!res.ok) {
      setRtError(res.error || 'Could not save route.');
      return;
    }
    addToast({ title: 'Route created', message: `${rtCode} added.`, type: 'success' });
    setRouteModal(false);
    setRtCode('');
    setRtName('');
  };

  const filteredRetailers = useMemo(
    () =>
      data.retailers.filter((r) => {
        if (routeFilter !== 'all' && r.routeId !== routeFilter) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        return true;
      }),
    [data.retailers, routeFilter, statusFilter]
  );

  const columns: ColumnDef<Retailer>[] = [
    {
      key: 'retailer',
      header: 'Retailer / Ref',
      sortValue: (r) => r.name,
      accessor: (r) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{r.name}</div>
          <div className="text-[11px] text-slate-400">{r.refCode} · {r.channel}</div>
        </div>
      ),
    },
    {
      key: 'area',
      header: 'Area & Address',
      sortValue: (r) => r.areaLabel,
      accessor: (r) => (
        <div className="text-xs">
          <div className="font-medium">{r.areaLabel} ({r.areaSqFt} sq.ft)</div>
          <div className="text-slate-500">{r.addressLabel}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      accessor: (r) => <span className="text-xs">{r.contact}</span>,
    },
    {
      key: 'route',
      header: 'Route / Visit Day',
      sortValue: (r) => r.routeId,
      accessor: (r) => {
        const rt = data.routes.find((x) => x.id === r.routeId);
        return (
          <div className="text-xs">
            <div className="font-medium">{rt?.code || '—'} · {r.visitDay}</div>
            <div className="text-slate-500">{r.salesRepName}</div>
          </div>
        );
      },
    },
    {
      key: 'credit',
      header: 'Credit Exposure',
      align: 'right',
      sortValue: (r) => getRetailerCreditSummary(r, data.invoices, data.orders).totalExposure,
      accessor: (r) => {
        const cs = getRetailerCreditSummary(r, data.invoices, data.orders, data.settings.creditWarningThresholdPct);
        return (
          <div className="text-xs">
            <div className={`font-semibold ${cs.status === 'Blocked' ? 'text-rose-600' : cs.status === 'Warning' ? 'text-amber-600' : 'text-slate-900 dark:text-white'}`}>
              {formatINR(cs.totalExposure, data.settings.currencySymbol)}
            </div>
            <div className="text-slate-500">Limit {formatINR(r.creditLimit, data.settings.currencySymbol)}</div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      accessor: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      accessor: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => navigate(`/retailers/${r.id}`)} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-royal-700" title="View ledger & profile">
            <Eye className="h-4 w-4" />
          </button>
          {perms.canManageRetailers && (
            <button type="button" onClick={() => openEditRetailer(r)} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-royal-700" title="Edit retailer">
              <Edit3 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Retailer & Route Registry"
        subtitle="Map retail outlets to weekly beat routes, inspect credit limits & ledgers. No live GPS tracking."
        actions={
          <>
            {perms.canExport && (
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() =>
                  exportToCSV(
                    'leo-retailers.csv',
                    filteredRetailers.map((r) => ({
                      Ref: r.refCode,
                      Name: r.name,
                      Channel: r.channel,
                      Area: r.areaLabel,
                      Contact: r.contact,
                      Route: data.routes.find((rt) => rt.id === r.routeId)?.code || '',
                      VisitDay: r.visitDay,
                      CreditLimit: r.creditLimit,
                      Status: r.status,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {perms.canManageRetailers && (
              <>
                <button type="button" className="btn-secondary text-xs" onClick={() => { setRtError(''); setRouteModal(true); }}>
                  <MapPin className="h-3.5 w-3.5" /> New Route
                </button>
                <button type="button" className="btn-primary text-xs" onClick={openNewRetailer}>
                  <Plus className="h-3.5 w-3.5" /> Add Retailer
                </button>
              </>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { key: 'list', label: `Retailers (${data.retailers.length})`, icon: Store },
          { key: 'routes', label: `Routes (${data.routes.length})`, icon: MapPin },
          { key: 'schedule', label: 'Weekly Visit Matrix', icon: Calendar },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.key
                  ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'list' && (
        <DataTable
          data={filteredRetailers}
          columns={columns}
          searchPlaceholder="Search retailer name, area, ref code, contact..."
          searchFn={(r, q) =>
            r.name.toLowerCase().includes(q) ||
            r.refCode.toLowerCase().includes(q) ||
            r.areaLabel.toLowerCase().includes(q) ||
            r.contact.toLowerCase().includes(q)
          }
          onRowClick={(r) => navigate(`/retailers/${r.id}`)}
          filterBar={
            <>
              <select value={routeFilter} onChange={(e) => setRouteFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                <option value="all">All Routes</option>
                {data.routes.map((rt) => <option key={rt.id} value={rt.id}>{rt.code} — {rt.name}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                <option value="all">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Credit Hold">Credit Hold</option>
                <option value="Archived">Archived</option>
              </select>
            </>
          }
        />
      )}

      {tab === 'routes' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.routes.map((rt) => {
            const count = data.retailers.filter((r) => r.routeId === rt.id && r.status !== 'Archived').length;
            const orderCount = data.orders.filter((o) => o.routeId === rt.id).length;
            return (
              <div key={rt.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="rounded bg-royal-50 px-2 py-0.5 font-mono text-[11px] font-bold text-royal-700 dark:bg-royal-950/60 dark:text-royal-300">{rt.code}</span>
                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{rt.name}</h3>
                    <p className="text-xs text-slate-500">{rt.territory}</p>
                  </div>
                  <StatusBadge status={rt.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {rt.visitDays.map((d) => (
                    <span key={d} className="rounded-full bg-citrus-100 px-2 py-0.5 text-[10px] font-semibold text-citrus-800 dark:bg-citrus-900/40 dark:text-citrus-300">{d}</span>
                  ))}
                </div>
                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  <div className="flex justify-between"><span>Sales Rep:</span><strong>{rt.salesRepName}</strong></div>
                  <div className="flex justify-between"><span>Vehicle Label:</span><span className="truncate font-medium">{rt.vehicleLabel}</span></div>
                  <div className="flex justify-between"><span>Mapped Retailers:</span><strong>{count}</strong></div>
                  <div className="flex justify-between"><span>Total Orders:</span><strong>{orderCount} / {rt.targetMonthlyOrders} target</strong></div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'schedule' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {VISIT_DAYS.map((day) => {
            const outlets = data.retailers.filter((r) => r.visitDay === day && r.status !== 'Archived');
            return (
              <div key={day} className="card flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/50">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{day}</span>
                  <span className="rounded-full bg-royal-100 px-1.5 py-0.5 text-[10px] font-semibold text-royal-800 dark:bg-royal-900/50 dark:text-royal-200">{outlets.length}</span>
                </div>
                <div className="space-y-2 p-2.5">
                  {outlets.map((r) => {
                    const rt = data.routes.find((x) => x.id === r.routeId);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => navigate(`/retailers/${r.id}`)}
                        className="block w-full rounded-lg border border-slate-200 p-2 text-left text-xs transition hover:border-royal-300 hover:bg-royal-50/40 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                        <div className="text-[10px] text-slate-500">{rt?.code} · {r.areaLabel}</div>
                        <div className="mt-1"><StatusBadge status={r.status} /></div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Retailer Modal */}
      <Modal
        open={retModal}
        onClose={() => setRetModal(false)}
        title={editingRet ? `Edit Retailer: ${editingRet.name}` : 'Register New Retailer'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRetModal(false)}>Cancel</button>
            <button type="submit" form="ret-form" className="btn-primary">{editingRet ? 'Save Changes' : 'Register Retailer'}</button>
          </>
        }
      >
        <form id="ret-form" onSubmit={handleSaveRetailer} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {retError && <div className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{retError}</div>}
          <div>
            <label className="label-text">Retailer Name *</label>
            <input className="input-field" value={rName} onChange={(e) => setRName(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Owner / Contact Person</label>
            <input className="input-field" value={rOwner} onChange={(e) => setROwner(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Channel / Group</label>
            <select className="input-field" value={rChannel} onChange={(e) => setRChannel(e.target.value as RetailerChannel)}>
              {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Contact Number *</label>
            <input className="input-field" value={rContact} onChange={(e) => setRContact(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Area Name *</label>
            <input className="input-field" value={rAreaLabel} onChange={(e) => setRAreaLabel(e.target.value)} placeholder="e.g. Anna Nagar" required />
          </div>
          <div>
            <label className="label-text">Shop Area (sq.ft)</label>
            <input type="number" min={0} className="input-field" value={rAreaSqFt} onChange={(e) => setRAreaSqFt(Number(e.target.value))} />
          </div>
          <div>
            <label className="label-text">Address Label</label>
            <select className="input-field" value={rAddressLabel} onChange={(e) => setRAddressLabel(e.target.value)}>
              {data.settings.addressLabels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Mapped Route *</label>
            <select className="input-field" value={rRouteId} onChange={(e) => setRRouteId(e.target.value)} required>
              {data.routes.map((rt) => <option key={rt.id} value={rt.id}>{rt.code} — {rt.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Scheduled Visit Day</label>
            <select className="input-field" value={rVisitDay} onChange={(e) => setRVisitDay(e.target.value as VisitDay)}>
              {VISIT_DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Credit Limit (₹)</label>
            <input type="number" min={0} className="input-field" value={rCreditLimit} onChange={(e) => setRCreditLimit(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">Payment Terms (Days)</label>
            <input type="number" min={0} max={90} className="input-field" value={rTermsDays} onChange={(e) => setRTermsDays(Number(e.target.value))} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Full Address</label>
            <textarea rows={2} className="input-field" value={rFullAddress} onChange={(e) => setRFullAddress(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Route Modal */}
      <Modal
        open={routeModal}
        onClose={() => setRouteModal(false)}
        title="Create New Sales Route"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRouteModal(false)}>Cancel</button>
            <button type="submit" form="route-form" className="btn-primary">Create Route</button>
          </>
        }
      >
        <form id="route-form" onSubmit={handleSaveRoute} className="space-y-3">
          {rtError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{rtError}</div>}
          <div>
            <label className="label-text">Route Code *</label>
            <input className="input-field" value={rtCode} onChange={(e) => setRtCode(e.target.value)} placeholder="e.g. RT-THN-07" required />
          </div>
          <div>
            <label className="label-text">Route Name *</label>
            <input className="input-field" value={rtName} onChange={(e) => setRtName(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Territory Description</label>
            <input className="input-field" value={rtTerritory} onChange={(e) => setRtTerritory(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Sales Representative</label>
            <select className="input-field" value={rtRepId} onChange={(e) => setRtRepId(e.target.value)}>
              {data.staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Vehicle Label</label>
            <input className="input-field" value={rtVehicle} onChange={(e) => setRtVehicle(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Visit Days</label>
            <div className="flex flex-wrap gap-1.5">
              {VISIT_DAYS.map((d) => {
                const active = rtDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRtDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                      active ? 'border-royal-700 bg-royal-700 text-white' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
