import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileWarning,
  Plus,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatDateShort,
  formatINR,
  getAgeingBucket,
} from '../../lib/rules';
import { exportToCSV } from '../../lib/export';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';
import { ClaimRecord, ClaimType, Invoice, PaymentCollection, PaymentMethod } from '../../types/domain';

export function CollectionsPage() {
  const {
    data,
    activeRole,
    recordPayment,
    reversePayment,
    createClaim,
    reviewClaim,
    addToast,
  } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const cur = data.settings.currencySymbol;

  const [tab, setTab] = useState<'invoices' | 'ageing' | 'payments' | 'claims'>('invoices');
  const [statusFilter, setStatusFilter] = useState('all');

  // Payment modal
  const [payModal, setPayModal] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI (Demo)');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payError, setPayError] = useState('');

  // Claim modal
  const [claimModal, setClaimModal] = useState(false);
  const [clmRetailerId, setClmRetailerId] = useState(data.retailers[0]?.id || '');
  const [clmInvoiceId, setClmInvoiceId] = useState('');
  const [clmType, setClmType] = useState<ClaimType>('Damage');
  const [clmAmount, setClmAmount] = useState(150);
  const [clmNote, setClmNote] = useState('');
  const [clmError, setClmError] = useState('');

  const openCollect = (inv?: Invoice) => {
    const target = inv || data.invoices.find((i) => i.outstandingAmount > 0 && i.status !== 'Reversed');
    if (target) {
      setPayInvoiceId(target.id);
      setPayAmount(target.outstandingAmount);
    }
    setPayRef('');
    setPayError('');
    setPayModal(true);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment({
      invoiceId: payInvoiceId,
      amount: Number(payAmount),
      receivedDate: payDate,
      method: payMethod,
      referenceNote: payRef || `${payMethod} simulated entry`,
    });
    if (!res.ok) {
      setPayError(res.error || 'Failed to record payment.');
      return;
    }
    addToast({ title: 'Simulated payment recorded', message: `${formatINR(payAmount, cur)} posted locally.`, type: 'success' });
    setPayModal(false);
  };

  const handleCreateClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clmNote.trim()) {
      setClmError('Provide shortage/damage or scheme note.');
      return;
    }
    const res = createClaim({
      retailerId: clmRetailerId,
      invoiceId: clmInvoiceId || undefined,
      claimType: clmType,
      amount: Number(clmAmount),
      shortageDamageNote: clmNote,
      submittedDate: new Date().toISOString().slice(0, 10),
    });
    if (!res.ok) {
      setClmError(res.error || 'Could not submit claim.');
      return;
    }
    addToast({ title: 'Claim submitted', type: 'success' });
    setClaimModal(false);
    setClmNote('');
  };

  const filteredInvoices = useMemo(
    () => data.invoices.filter((i) => statusFilter === 'all' || i.status === statusFilter),
    [data.invoices, statusFilter]
  );

  const ageingBuckets = useMemo(() => {
    const buckets: Record<string, { count: number; amount: number }> = {
      Current: { count: 0, amount: 0 },
      '1-15 Days': { count: 0, amount: 0 },
      '16-30 Days': { count: 0, amount: 0 },
      '31-60 Days': { count: 0, amount: 0 },
      '60+ Days': { count: 0, amount: 0 },
    };
    for (const inv of data.invoices) {
      if (inv.outstandingAmount <= 0 || inv.status === 'Reversed') continue;
      const b = getAgeingBucket(inv.dueDate);
      buckets[b].count += 1;
      buckets[b].amount += inv.outstandingAmount;
    }
    return buckets;
  }, [data.invoices]);

  const invColumns: ColumnDef<Invoice>[] = [
    {
      key: 'ref',
      header: 'Invoice / Date',
      sortValue: (i) => i.refCode,
      accessor: (i) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{i.refCode}</div>
          <div className="text-[11px] text-slate-400">{formatDateShort(i.invoiceDate)}</div>
        </div>
      ),
    },
    {
      key: 'retailer',
      header: 'Retailer / Route',
      accessor: (i) => (
        <div className="text-xs">
          <div className="font-medium text-slate-900 dark:text-white">{data.retailers.find((r) => r.id === i.retailerId)?.name || 'Retailer'}</div>
          <div className="text-slate-500">{data.routes.find((r) => r.id === i.routeId)?.code}</div>
        </div>
      ),
    },
    { key: 'due', header: 'Due Date', sortValue: (i) => i.dueDate, accessor: (i) => <span className="text-xs">{formatDateShort(i.dueDate)}</span> },
    { key: 'net', header: 'Net Amount', align: 'right', sortValue: (i) => i.netAmount, accessor: (i) => <span className="text-xs font-medium">{formatINR(i.netAmount, cur)}</span> },
    { key: 'paid', header: 'Paid / CN', align: 'right', accessor: (i) => <span className="text-xs text-emerald-600">{formatINR(i.paidAmount + i.creditNoteAmount, cur)}</span> },
    { key: 'out', header: 'Outstanding', align: 'right', sortValue: (i) => i.outstandingAmount, accessor: (i) => <span className="text-xs font-bold">{formatINR(i.outstandingAmount, cur)}</span> },
    { key: 'status', header: 'Status', sortValue: (i) => i.status, accessor: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'act',
      header: 'Actions',
      align: 'right',
      accessor: (i) =>
        i.outstandingAmount > 0 && perms.canCollectPayments ? (
          <button type="button" onClick={() => openCollect(i)} className="btn-secondary py-1 text-[11px]">
            Collect
          </button>
        ) : null,
    },
  ];

  const payColumns: ColumnDef<PaymentCollection>[] = [
    { key: 'ref', header: 'Receipt Ref', sortValue: (p) => p.refCode, accessor: (p) => <span className="font-semibold text-royal-700">{p.refCode}</span> },
    {
      key: 'ret',
      header: 'Retailer / Invoice',
      accessor: (p) => (
        <div className="text-xs">
          <div className="font-medium">{data.retailers.find((r) => r.id === p.retailerId)?.name}</div>
          <div className="text-slate-500">{data.invoices.find((i) => i.id === p.invoiceId)?.refCode}</div>
        </div>
      ),
    },
    { key: 'method', header: 'Payment Label', accessor: (p) => <span className="text-xs">{p.method}</span> },
    { key: 'date', header: 'Received', sortValue: (p) => p.receivedDate, accessor: (p) => <span className="text-xs">{formatDateShort(p.receivedDate)}</span> },
    { key: 'amt', header: 'Amount', align: 'right', sortValue: (p) => p.amount, accessor: (p) => <span className={`text-xs font-bold ${p.isReversed ? 'line-through text-slate-400' : 'text-emerald-700'}`}>{formatINR(p.amount, cur)}</span> },
    {
      key: 'state',
      header: 'Note / State',
      accessor: (p) =>
        p.isReversed ? (
          <StatusBadge status="Reversed" />
        ) : (
          <span className="text-[11px] text-slate-500">{p.referenceNote}</span>
        ),
    },
    {
      key: 'act',
      header: '',
      align: 'right',
      accessor: (p) =>
        !p.isReversed && perms.canApproveClaims ? (
          <button
            type="button"
            onClick={() => {
              const res = reversePayment(p.id, 'Reversed by accounts review');
              if (res.ok) addToast({ title: `Reversed ${p.refCode}`, type: 'warning' });
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50"
            title="Reverse payment"
          >
            <RotateCcw className="h-3 w-3" /> Reverse
          </button>
        ) : null,
    },
  ];

  const claimColumns: ColumnDef<ClaimRecord>[] = [
    {
      key: 'ref',
      header: 'Claim / Date',
      sortValue: (c) => c.refCode,
      accessor: (c) => (
        <div>
          <div className="font-semibold text-royal-700">{c.refCode}</div>
          <div className="text-[11px] text-slate-400">{formatDateShort(c.submittedDate)}</div>
        </div>
      ),
    },
    {
      key: 'ret',
      header: 'Retailer / Type',
      accessor: (c) => (
        <div className="text-xs">
          <div className="font-medium">{data.retailers.find((r) => r.id === c.retailerId)?.name}</div>
          <div className="text-slate-500">{c.claimType} {c.creditNoteNo ? `· ${c.creditNoteNo}` : ''}</div>
        </div>
      ),
    },
    { key: 'note', header: 'Shortage / Damage Note', accessor: (c) => <span className="line-clamp-2 max-w-xs text-xs text-slate-600 dark:text-slate-300">{c.shortageDamageNote}</span> },
    { key: 'amt', header: 'Amount', align: 'right', sortValue: (c) => c.amount, accessor: (c) => <span className="text-xs font-bold">{formatINR(c.amount, cur)}</span> },
    { key: 'status', header: 'Status', sortValue: (c) => c.status, accessor: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'act',
      header: 'Review',
      align: 'right',
      accessor: (c) => {
        if (!perms.canApproveClaims) return null;
        if (['Submitted', 'Under Review'].includes(c.status)) {
          return (
            <div className="inline-flex gap-1">
              <button
                type="button"
                onClick={() => {
                  reviewClaim(c.id, 'Approved', 'Approved for credit note');
                  addToast({ title: `Approved ${c.refCode}`, type: 'success' });
                }}
                className="rounded bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => {
                  reviewClaim(c.id, 'Rejected', 'Rejected after verification');
                  addToast({ title: `Rejected ${c.refCode}`, type: 'warning' });
                }}
                className="rounded bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                Reject
              </button>
            </div>
          );
        }
        if (c.status === 'Approved') {
          return (
            <button
              type="button"
              onClick={() => {
                reviewClaim(c.id, 'Credit Note Posted', 'Credit note posted to invoice/ledger');
                addToast({ title: `Credit Note posted for ${c.refCode}`, type: 'success' });
              }}
              className="btn-primary py-1 text-[11px]"
            >
              <CheckCircle2 className="h-3 w-3" /> Post CN
            </button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Collections & Claims"
        subtitle="Retailer ledger, invoice ageing, simulated payment receipts, and scheme/damage claim credit notes."
        actions={
          <>
            {perms.canExport && (
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() =>
                  exportToCSV(
                    'leo-invoices-ledger.csv',
                    data.invoices.map((i) => ({
                      Invoice: i.refCode,
                      Retailer: data.retailers.find((r) => r.id === i.retailerId)?.name || '',
                      DueDate: i.dueDate,
                      NetAmount: i.netAmount,
                      Paid: i.paidAmount,
                      CreditNote: i.creditNoteAmount,
                      Outstanding: i.outstandingAmount,
                      Status: i.status,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            <button type="button" className="btn-secondary text-xs" onClick={() => setClaimModal(true)}>
              <FileWarning className="h-3.5 w-3.5" /> New Claim
            </button>
            {perms.canCollectPayments && (
              <button type="button" className="btn-primary text-xs" onClick={() => openCollect()}>
                <Plus className="h-3.5 w-3.5" /> Record Payment (Demo)
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { key: 'invoices', label: `Invoices (${data.invoices.length})`, icon: Receipt },
          { key: 'ageing', label: 'Ageing Buckets', icon: Clock },
          { key: 'payments', label: `Payments (${data.payments.length})`, icon: CreditCard },
          { key: 'claims', label: `Claims & Credit Notes (${data.claims.length})`, icon: FileWarning },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold ${
                tab === t.key ? 'border-royal-700 text-royal-700 dark:border-citrus-400 dark:text-citrus-400' : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'invoices' && (
        <DataTable
          data={filteredInvoices}
          columns={invColumns}
          searchPlaceholder="Search invoice or retailer..."
          searchFn={(i, q) => {
            const ret = data.retailers.find((r) => r.id === i.retailerId);
            return i.refCode.toLowerCase().includes(q) || Boolean(ret?.name.toLowerCase().includes(q));
          }}
          filterBar={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Paid">Paid</option>
            </select>
          }
        />
      )}

      {tab === 'ageing' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(ageingBuckets).map(([bucket, info]) => (
            <div key={bucket} className="card p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{bucket}</div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{formatINR(info.amount, cur)}</div>
              <div className="mt-1 text-xs text-slate-500">{info.count} open invoice(s)</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'payments' && (
        <DataTable
          data={data.payments}
          columns={payColumns}
          searchPlaceholder="Search receipt ref or method..."
          searchFn={(p, q) => p.refCode.toLowerCase().includes(q) || p.method.toLowerCase().includes(q) || p.referenceNote.toLowerCase().includes(q)}
        />
      )}

      {tab === 'claims' && (
        <DataTable
          data={data.claims}
          columns={claimColumns}
          searchPlaceholder="Search claim ref, type or note..."
          searchFn={(c, q) => c.refCode.toLowerCase().includes(q) || c.claimType.toLowerCase().includes(q) || c.shortageDamageNote.toLowerCase().includes(q)}
        />
      )}

      {/* Record Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title="Record Simulated Payment Receipt"
        subtitle="Demonstration entry only — no real bank, UPI or payment gateway transaction occurs."
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setPayModal(false)}>Cancel</button>
            <button type="submit" form="pay-form" className="btn-primary">Post Receipt</button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleRecordPayment} className="space-y-3">
          {payError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{payError}</div>}
          <div>
            <label className="label-text">Invoice *</label>
            <select
              className="input-field"
              value={payInvoiceId}
              onChange={(e) => {
                setPayInvoiceId(e.target.value);
                const inv = data.invoices.find((i) => i.id === e.target.value);
                if (inv) setPayAmount(inv.outstandingAmount);
              }}
              required
            >
              {data.invoices
                .filter((i) => i.outstandingAmount > 0 && i.status !== 'Reversed')
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.refCode} — {data.retailers.find((r) => r.id === i.retailerId)?.name} (Due {formatINR(i.outstandingAmount, cur)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Amount (₹)</label>
              <input type="number" min={1} step="0.01" className="input-field" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} required />
            </div>
            <div>
              <label className="label-text">Received Date</label>
              <input type="date" className="input-field" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="label-text">Payment Method (Simulated)</label>
            <select className="input-field" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
              <option value="UPI (Demo)">UPI (Demo)</option>
              <option value="NEFT/RTGS (Demo)">NEFT/RTGS (Demo)</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>
          <div>
            <label className="label-text">Reference / Receipt Note</label>
            <input className="input-field" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. UTR-DEMO-1234" />
          </div>
        </form>
      </Modal>

      {/* Claim Modal */}
      <Modal
        open={claimModal}
        onClose={() => setClaimModal(false)}
        title="Submit Trade Scheme / Damage Claim"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setClaimModal(false)}>Cancel</button>
            <button type="submit" form="clm-form" className="btn-primary">Submit Claim</button>
          </>
        }
      >
        <form id="clm-form" onSubmit={handleCreateClaim} className="space-y-3">
          {clmError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{clmError}</div>}
          <div>
            <label className="label-text">Retailer *</label>
            <select className="input-field" value={clmRetailerId} onChange={(e) => setClmRetailerId(e.target.value)}>
              {data.retailers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Linked Invoice (optional)</label>
            <select className="input-field" value={clmInvoiceId} onChange={(e) => setClmInvoiceId(e.target.value)}>
              <option value="">None / General Ledger</option>
              {data.invoices.filter((i) => i.retailerId === clmRetailerId).map((i) => (
                <option key={i.id} value={i.id}>{i.refCode} ({formatINR(i.netAmount, cur)})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Claim Type</label>
              <select className="input-field" value={clmType} onChange={(e) => setClmType(e.target.value as ClaimType)}>
                <option value="Damage">Damage</option>
                <option value="Shortage">Shortage</option>
                <option value="Trade Scheme">Trade Scheme</option>
                <option value="Expiry Return">Expiry Return</option>
                <option value="Rate Difference">Rate Difference</option>
              </select>
            </div>
            <div>
              <label className="label-text">Claim Amount (₹)</label>
              <input type="number" min={1} step="0.01" className="input-field" value={clmAmount} onChange={(e) => setClmAmount(Number(e.target.value))} required />
            </div>
          </div>
          <div>
            <label className="label-text">Shortage / Damage / Scheme Note *</label>
            <textarea rows={3} className="input-field" value={clmNote} onChange={(e) => setClmNote(e.target.value)} required />
          </div>
        </form>
      </Modal>
    </div>
  );
}
