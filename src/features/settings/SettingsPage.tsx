import React, { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Building2,
  Database,
  Download,
  RotateCcw,
  Shield,
  Sliders,
  Upload,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import { ROLE_PERMISSIONS } from '../../lib/rules';
import { exportToJSON } from '../../lib/export';
import { ConfirmDialog, PageHeader } from '../../components/ui/common';
import { RoleId } from '../../types/domain';

export function SettingsPage() {
  const {
    data,
    theme,
    setTheme,
    activeRole,
    setActiveRole,
    updateSettings,
    importBackupJSON,
    resetDemoData,
    addToast,
  } = useDistributionStore();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'profile' | 'rules' | 'roles' | 'data' | 'activity'>(
    params.get('tab') === 'activity' ? 'activity' : 'profile'
  );
  const [resetOpen, setResetOpen] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Local editable settings form
  const [companyName, setCompanyName] = useState(data.settings.companyName);
  const [branchName, setBranchName] = useState(data.settings.branchName);
  const [address, setAddress] = useState(data.settings.address);
  const [cityState, setCityState] = useState(data.settings.cityState);
  const [phone, setPhone] = useState(data.settings.phone);
  const [email, setEmail] = useState(data.settings.email);
  const [gstinDemo, setGstinDemo] = useState(data.settings.gstinDemo);
  const [invoiceFooterNote, setInvoiceFooterNote] = useState(data.settings.invoiceFooterNote);

  const [defaultTerms, setDefaultTerms] = useState(data.settings.defaultPaymentTermsDays);
  const [creditWarnPct, setCreditWarnPct] = useState(data.settings.creditWarningThresholdPct);
  const [allowBackorderHold, setAllowBackorderHold] = useState(data.settings.allowBackorderHold);
  const [autoApplyBestScheme, setAutoApplyBestScheme] = useState(data.settings.autoApplyBestScheme);
  const [approvalAbove, setApprovalAbove] = useState(data.settings.requireApprovalAboveAmount);

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      companyName,
      branchName,
      address,
      cityState,
      phone,
      email,
      gstinDemo,
      invoiceFooterNote,
    });
  };

  const saveRules = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      defaultPaymentTermsDays: Number(defaultTerms),
      creditWarningThresholdPct: Number(creditWarnPct),
      allowBackorderHold,
      autoApplyBestScheme,
      requireApprovalAboveAmount: Number(approvalAbove),
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErrors([]);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importBackupJSON(parsed);
      if (!res.ok) {
        setImportErrors(res.errors);
        addToast({ title: 'Restore rejected', message: 'Backup failed integrity checks.', type: 'error' });
      }
    } catch {
      setImportErrors(['Invalid JSON file format.']);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Local Data"
        subtitle="Configure distributor profile, credit & approval rules, simulated role permissions, backups and audit trail."
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { key: 'profile', label: 'Business Profile', icon: Building2 },
          { key: 'rules', label: 'Rules & Theme', icon: Sliders },
          { key: 'roles', label: 'Role Matrix', icon: Shield },
          { key: 'data', label: 'Backup & Reset', icon: Database },
          { key: 'activity', label: `Activity Log (${data.activities.length})`, icon: Activity },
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

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <div>
            <label className="label-text">Distributor Company Name</label>
            <input className="input-field" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Branch / Depot Label</label>
            <input className="input-field" value={branchName} onChange={(e) => setBranchName(e.target.value)} required />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Depot Address</label>
            <input className="input-field" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <label className="label-text">City / State / PIN</label>
            <input className="input-field" value={cityState} onChange={(e) => setCityState(e.target.value)} />
          </div>
          <div>
            <label className="label-text">GSTIN (Demo Label)</label>
            <input className="input-field" value={gstinDemo} onChange={(e) => setGstinDemo(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Phone</label>
            <input className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Email</label>
            <input className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Printable Document Footer Note</label>
            <textarea rows={2} className="input-field" value={invoiceFooterNote} onChange={(e) => setInvoiceFooterNote(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary text-xs">Save Business Profile</button>
          </div>
        </form>
      )}

      {tab === 'rules' && (
        <form onSubmit={saveRules} className="card space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Default Payment Terms (Days)</label>
              <input type="number" min={0} max={90} className="input-field" value={defaultTerms} onChange={(e) => setDefaultTerms(Number(e.target.value))} />
            </div>
            <div>
              <label className="label-text">Credit Warning Threshold (%)</label>
              <input type="number" min={10} max={100} className="input-field" value={creditWarnPct} onChange={(e) => setCreditWarnPct(Number(e.target.value))} />
            </div>
            <div>
              <label className="label-text">Approval Threshold (₹)</label>
              <input type="number" min={0} className="input-field" value={approvalAbove} onChange={(e) => setApprovalAbove(Number(e.target.value))} />
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={allowBackorderHold} onChange={(e) => setAllowBackorderHold(e.target.checked)} className="h-4 w-4 rounded" />
              Auto-place credit-blocked orders on Backorder Hold
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={autoApplyBestScheme} onChange={(e) => setAutoApplyBestScheme(e.target.checked)} className="h-4 w-4 rounded" />
              Auto-suggest & apply best eligible trade scheme on Order Cart
            </label>
          </div>
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="label-text">Appearance Theme</label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setTheme('light')} className={theme === 'light' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>Light</button>
              <button type="button" onClick={() => setTheme('dark')} className={theme === 'dark' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>Dark</button>
            </div>
          </div>
          <div>
            <button type="submit" className="btn-primary text-xs">Save Business Rules</button>
          </div>
        </form>
      )}

      {tab === 'roles' && (
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800 dark:border-slate-800 dark:bg-amber-950/30 dark:text-amber-300">
            Simulated frontend-only role matrix for demonstration. Not production authentication or security.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900/60">
                <tr>
                  <th className="px-3.5 py-2.5">Role</th>
                  <th className="px-2 py-2.5 text-center">Catalogue</th>
                  <th className="px-2 py-2.5 text-center">Retailers</th>
                  <th className="px-2 py-2.5 text-center">Schemes</th>
                  <th className="px-2 py-2.5 text-center">Orders</th>
                  <th className="px-2 py-2.5 text-center">Approve</th>
                  <th className="px-2 py-2.5 text-center">Dispatch</th>
                  <th className="px-2 py-2.5 text-center">Collect</th>
                  <th className="px-2 py-2.5 text-center">Claims</th>
                  <th className="px-3.5 py-2.5 text-right">Switch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(Object.keys(ROLE_PERMISSIONS) as RoleId[]).map((rid) => {
                  const r = ROLE_PERMISSIONS[rid];
                  const yn = (v: boolean) => (v ? <span className="font-bold text-emerald-600">✓</span> : <span className="text-slate-300">—</span>);
                  return (
                    <tr key={rid} className={activeRole === rid ? 'bg-royal-50/40 dark:bg-royal-950/20' : ''}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.label}</div>
                        <div className="text-[10px] text-slate-500">{r.description}</div>
                      </td>
                      <td className="px-2 py-2 text-center">{yn(r.canManageCatalogue)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canManageRetailers)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canManageSchemes)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canCreateOrders)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canApproveOrders)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canAllocateDispatch)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canCollectPayments)}</td>
                      <td className="px-2 py-2 text-center">{yn(r.canApproveClaims)}</td>
                      <td className="px-3.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveRole(rid)}
                          disabled={activeRole === rid}
                          className="btn-secondary py-1 text-[11px]"
                        >
                          {activeRole === rid ? 'Active' : 'Use Role'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="card space-y-3 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">JSON Backup & Restore</h3>
            <p className="text-xs text-slate-500">
              All records persist in browser localStorage (schema v{data.schemaVersion}). Export a full snapshot or restore a validated JSON backup. Invalid files are rejected without overwriting current data.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary text-xs"
                onClick={() => exportToJSON(`leo-distribution360-backup-${new Date().toISOString().slice(0, 10)}.json`, data)}
              >
                <Download className="h-3.5 w-3.5" /> Export Backup JSON
              </button>
              <button type="button" className="btn-secondary text-xs" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Restore Backup JSON
              </button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
            </div>
            {importErrors.length > 0 && (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <div className="font-semibold">Integrity check failed:</div>
                <ul className="mt-1 list-disc pl-4">
                  {importErrors.map((err, i) => <li key={i}>{err}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="card space-y-3 border-rose-200 p-5 dark:border-rose-900/60">
            <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
            <p className="text-xs text-slate-500">
              Clears your local edits and restores the default Sri Murugan Consumer Agencies (Madurai) FMCG demonstration dataset.
            </p>
            <button type="button" className="btn-danger text-xs" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </button>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {data.activities.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{a.module}</span>
                <span className="ml-2 font-semibold text-slate-900 dark:text-white">{a.action}</span>
                <span className="ml-2 text-slate-600 dark:text-slate-300">{a.summary}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {a.actorName} · {new Date(a.timestamp).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset all demo data?"
        message="This will permanently erase any orders, retailers, payments or settings you edited in this browser and restore the initial synthetic dataset."
        confirmLabel="Yes, Reset Data"
        danger
      />
    </div>
  );
}
