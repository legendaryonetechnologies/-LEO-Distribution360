import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, FlaskConical, Plus, RotateCcw, Tag } from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  evaluateTradeScheme,
  formatDateShort,
  formatINR,
  getUnitPriceForChannel,
} from '../../lib/rules';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';
import { RetailerChannel, SchemeStatus, SchemeType, StackingRule, TradeScheme } from '../../types/domain';

const CHANNELS: RetailerChannel[] = ['General Trade', 'Modern Trade', 'Kirana', 'Supermarket', 'HoReCa', 'Pharmacy'];

export function SchemesPage() {
  const { data, activeRole, saveScheme, archiveScheme, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const navigate = useNavigate();

  const [tab, setTab] = useState<'list' | 'tester'>('list');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [schemeType, setSchemeType] = useState<SchemeType>('Free Quantity');
  const [eligibleSkuId, setEligibleSkuId] = useState(data.products[0]?.id || '');
  const [eligibleChannel, setEligibleChannel] = useState<string>('all');
  const [minQtyPieces, setMinQtyPieces] = useState(24);
  const [freeQtyPieces, setFreeQtyPieces] = useState(2);
  const [discountPct, setDiscountPct] = useState(5);
  const [flatDiscountAmount, setFlatDiscountAmount] = useState(200);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [stackingRule, setStackingRule] = useState<StackingRule>('Exclusive');
  const [maxRedemptions, setMaxRedemptions] = useState(100);
  const [formError, setFormError] = useState('');

  // Simulator / Tester state
  const [testSkuId, setTestSkuId] = useState(data.products[0]?.id || '');
  const [testChannel, setTestChannel] = useState<RetailerChannel>('Supermarket');
  const [testQty, setTestQty] = useState(48);
  const [testDate, setTestDate] = useState(new Date().toISOString().slice(0, 10));

  const filtered = useMemo(
    () => data.schemes.filter((s) => statusFilter === 'all' || s.status === statusFilter),
    [data.schemes, statusFilter]
  );

  const testResults = useMemo(() => {
    const prod = data.products.find((p) => p.id === testSkuId);
    if (!prod) return [];
    const unitPrice = getUnitPriceForChannel(prod, testChannel);
    return data.schemes
      .map((s) =>
        evaluateTradeScheme(s, {
          productId: testSkuId,
          retailerChannel: testChannel,
          quantityPieces: testQty,
          unitPrice,
          asOfDate: testDate,
        })
      )
      .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.effectiveValue - a.effectiveValue);
  }, [data.schemes, data.products, testSkuId, testChannel, testQty, testDate]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Scheme name is required.');
      return;
    }
    const res = saveScheme({
      name,
      description,
      schemeType,
      eligibleSkuIds: eligibleSkuId === 'all' ? [] : [eligibleSkuId],
      eligibleChannels: eligibleChannel === 'all' ? [] : [eligibleChannel as RetailerChannel],
      minQtyPieces: Number(minQtyPieces),
      freeQtyPieces: schemeType === 'Free Quantity' ? Number(freeQtyPieces) : 0,
      discountPct: schemeType === 'Percentage Discount' ? Number(discountPct) : 0,
      flatDiscountAmount: schemeType === 'Flat Amount' ? Number(flatDiscountAmount) : 0,
      startDate,
      endDate,
      stackingRule,
      maxRedemptions: Number(maxRedemptions),
      status: 'Active' as SchemeStatus,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not save scheme.');
      return;
    }
    addToast({ title: 'Trade scheme created', message: `${name} is now active.`, type: 'success' });
    setModalOpen(false);
    setName('');
    setDescription('');
    setFormError('');
  };

  const columns: ColumnDef<TradeScheme>[] = [
    {
      key: 'ref',
      header: 'Scheme / Ref',
      sortValue: (s) => s.refCode,
      accessor: (s) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{s.refCode}</div>
          <div className="text-[11px] text-slate-500">{s.name}</div>
        </div>
      ),
    },
    {
      key: 'skus',
      header: 'Eligible SKUs',
      accessor: (s) => (
        <span className="text-xs">
          {s.eligibleSkuIds.length === 0
            ? 'All SKUs'
            : s.eligibleSkuIds
                .map((id) => data.products.find((p) => p.id === id)?.sku || id)
                .join(', ')}
        </span>
      ),
    },
    {
      key: 'benefit',
      header: 'Min Qty / Benefit',
      accessor: (s) => (
        <div className="text-xs">
          <div className="font-semibold">
            {s.schemeType === 'Free Quantity'
              ? `${s.freeQtyPieces} pcs Free`
              : s.schemeType === 'Percentage Discount'
              ? `${s.discountPct}% Off`
              : `${formatINR(s.flatDiscountAmount)} Flat`}
          </div>
          <div className="text-slate-500">Min {s.minQtyPieces} pcs · {s.stackingRule}</div>
        </div>
      ),
    },
    {
      key: 'validity',
      header: 'Validity Window',
      sortValue: (s) => s.endDate,
      accessor: (s) => (
        <div className="text-xs">
          <div>{formatDateShort(s.startDate)}</div>
          <div className="text-slate-500">to {formatDateShort(s.endDate)}</div>
        </div>
      ),
    },
    {
      key: 'channels',
      header: 'Retailer Group',
      accessor: (s) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {s.eligibleChannels.length === 0 ? 'All Channels' : s.eligibleChannels.join(', ')}
        </span>
      ),
    },
    {
      key: 'used',
      header: 'Used',
      align: 'right',
      sortValue: (s) => s.redemptionsUsed,
      accessor: (s) => <span className="text-xs font-semibold">{s.redemptionsUsed} / {s.maxRedemptions || '∞'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (s) => s.status,
      accessor: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      accessor: (s) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {perms.canArchive && (
            <button
              type="button"
              onClick={() => archiveScheme(s.id, s.status === 'Archived')}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
              title={s.status === 'Archived' ? 'Restore' : 'Archive'}
            >
              {s.status === 'Archived' ? <RotateCcw className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Trade Schemes & Pricing"
        subtitle="Configure free-quantity and discount promotions, validate stacking rules, and test eligibility before ordering."
        actions={
          <>
            <button type="button" className="btn-secondary text-xs" onClick={() => setTab(tab === 'tester' ? 'list' : 'tester')}>
              <FlaskConical className="h-3.5 w-3.5" /> {tab === 'tester' ? 'Back to Schemes' : 'Test Scheme Sandbox'}
            </button>
            {perms.canManageSchemes && (
              <button type="button" className="btn-primary text-xs" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Scheme
              </button>
            )}
          </>
        }
      />

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold ${
            tab === 'list' ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
          }`}
        >
          <Tag className="h-3.5 w-3.5" /> Schemes ({data.schemes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('tester')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold ${
            tab === 'tester' ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" /> Eligibility Simulator
        </button>
      </div>

      {tab === 'list' ? (
        <DataTable
          data={filtered}
          columns={columns}
          searchPlaceholder="Search scheme code or title..."
          searchFn={(s, q) => s.refCode.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)}
          onRowClick={(s) => navigate(`/schemes/${s.id}`)}
          filterBar={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Expired">Expired</option>
              <option value="Archived">Archived</option>
            </select>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label-text">Test SKU</label>
              <select className="input-field" value={testSkuId} onChange={(e) => setTestSkuId(e.target.value)}>
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Retailer Channel</label>
              <select className="input-field" value={testChannel} onChange={(e) => setTestChannel(e.target.value as RetailerChannel)}>
                {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Order Quantity (base pcs)</label>
              <input type="number" min={1} className="input-field" value={testQty} onChange={(e) => setTestQty(Math.max(1, Number(e.target.value)))} />
            </div>
            <div>
              <label className="label-text">Order Date</label>
              <input type="date" className="input-field" value={testDate} onChange={(e) => setTestDate(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {testResults.map((res) => (
              <div
                key={res.scheme.id}
                className={`card p-4 ${res.eligible ? 'border-citrus-400 bg-citrus-50/30 dark:bg-citrus-950/15' : 'opacity-75'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-royal-700 dark:text-royal-400">{res.scheme.refCode} · {res.scheme.name}</div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{res.scheme.description}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      res.eligible ? 'bg-citrus-500 text-slate-950' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {res.eligible ? 'Eligible' : 'Not Eligible'}
                  </span>
                </div>
                {res.eligible ? (
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                    <span>Free Qty: <strong className="text-emerald-700 dark:text-emerald-300">{res.freePieces} pcs</strong></span>
                    <span>Discount: <strong className="text-emerald-700 dark:text-emerald-300">{formatINR(res.discountAmount)}</strong></span>
                    <span>Est. Total Benefit: <strong className="text-royal-700 dark:text-royal-300">{formatINR(res.effectiveValue)}</strong></span>
                  </div>
                ) : (
                  <div className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">
                    {res.reasons.join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Trade Scheme"
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="scheme-form" className="btn-primary">Create Scheme</button>
          </>
        }
      >
        <form id="scheme-form" onSubmit={handleSave} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {formError && <div className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</div>}
          <div className="sm:col-span-2">
            <label className="label-text">Scheme Name *</label>
            <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Summer Beverage 24+3" required />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Description</label>
            <textarea rows={2} className="input-field" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Scheme Type</label>
            <select className="input-field" value={schemeType} onChange={(e) => setSchemeType(e.target.value as SchemeType)}>
              <option value="Free Quantity">Free Quantity</option>
              <option value="Percentage Discount">Percentage Discount</option>
              <option value="Flat Amount">Flat Amount</option>
            </select>
          </div>
          <div>
            <label className="label-text">Stacking Rule</label>
            <select className="input-field" value={stackingRule} onChange={(e) => setStackingRule(e.target.value as StackingRule)}>
              <option value="Exclusive">Exclusive</option>
              <option value="Stackable">Stackable</option>
              <option value="Best Value">Best Value</option>
            </select>
          </div>
          <div>
            <label className="label-text">Eligible SKU</label>
            <select className="input-field" value={eligibleSkuId} onChange={(e) => setEligibleSkuId(e.target.value)}>
              <option value="all">All Active SKUs</option>
              {data.products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Retailer Channel</label>
            <select className="input-field" value={eligibleChannel} onChange={(e) => setEligibleChannel(e.target.value)}>
              <option value="all">All Channels</option>
              {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Minimum Quantity (pcs) *</label>
            <input type="number" min={1} className="input-field" value={minQtyPieces} onChange={(e) => setMinQtyPieces(Number(e.target.value))} required />
          </div>
          {schemeType === 'Free Quantity' && (
            <div>
              <label className="label-text">Free Quantity (pcs per slab)</label>
              <input type="number" min={1} className="input-field" value={freeQtyPieces} onChange={(e) => setFreeQtyPieces(Number(e.target.value))} required />
            </div>
          )}
          {schemeType === 'Percentage Discount' && (
            <div>
              <label className="label-text">Discount Percentage (%)</label>
              <input type="number" min={0.5} max={50} step="0.5" className="input-field" value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} required />
            </div>
          )}
          {schemeType === 'Flat Amount' && (
            <div>
              <label className="label-text">Flat Discount Amount (₹)</label>
              <input type="number" min={1} className="input-field" value={flatDiscountAmount} onChange={(e) => setFlatDiscountAmount(Number(e.target.value))} required />
            </div>
          )}
          <div>
            <label className="label-text">Start Date</label>
            <input type="date" className="input-field" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">End Date</label>
            <input type="date" className="input-field" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Max Redemptions (0 = unlimited)</label>
            <input type="number" min={0} className="input-field" value={maxRedemptions} onChange={(e) => setMaxRedemptions(Number(e.target.value))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
