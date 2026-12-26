import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  CreditCard,
  Package,
  Search,
  Store,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';

interface SearchResult {
  id: string;
  label: string;
  sublabel: string;
  category: string;
  path: string;
  icon: typeof Package;
}

export function GlobalSearchModal() {
  const open = useDistributionStore((s) => s.globalSearchOpen);
  const setOpen = useDistributionStore((s) => s.setGlobalSearchOpen);
  const data = useDistributionStore((s) => s.data);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    for (const p of data.products) {
      if (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.refCode.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)) {
        list.push({ id: p.id, label: p.name, sublabel: `${p.sku} · ${p.brand}`, category: 'SKU', path: `/catalogue/${p.id}`, icon: Package });
      }
    }
    for (const r of data.retailers) {
      if (!q || r.name.toLowerCase().includes(q) || r.refCode.toLowerCase().includes(q) || r.areaLabel.toLowerCase().includes(q)) {
        list.push({ id: r.id, label: r.name, sublabel: `${r.refCode} · ${r.areaLabel}`, category: 'Retailer', path: `/retailers/${r.id}`, icon: Store });
      }
    }
    for (const s of data.schemes) {
      if (!q || s.name.toLowerCase().includes(q) || s.refCode.toLowerCase().includes(q)) {
        list.push({ id: s.id, label: s.name, sublabel: `${s.refCode} · ${s.schemeType}`, category: 'Scheme', path: `/schemes/${s.id}`, icon: Tag });
      }
    }
    for (const o of data.orders) {
      const ret = data.retailers.find((r) => r.id === o.retailerId);
      if (!q || o.refCode.toLowerCase().includes(q) || ret?.name.toLowerCase().includes(q)) {
        list.push({ id: o.id, label: o.refCode, sublabel: `${ret?.name || 'Retailer'} · ${o.stage}`, category: 'Order', path: `/orders/${o.id}`, icon: ClipboardList });
      }
    }
    for (const d of data.dispatches) {
      if (!q || d.refCode.toLowerCase().includes(q) || d.routeManifestNo.toLowerCase().includes(q)) {
        list.push({ id: d.id, label: `${d.refCode} (${d.routeManifestNo})`, sublabel: d.stage, category: 'Dispatch', path: `/warehouse/${d.id}`, icon: Truck });
      }
    }
    for (const i of data.invoices) {
      const ret = data.retailers.find((r) => r.id === i.retailerId);
      if (!q || i.refCode.toLowerCase().includes(q) || ret?.name.toLowerCase().includes(q)) {
        list.push({ id: i.id, label: i.refCode, sublabel: `${ret?.name || 'Retailer'} · ${i.status}`, category: 'Invoice', path: `/collections`, icon: CreditCard });
      }
    }

    return list.slice(0, 14);
  }, [data, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-20 backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKUs, retailers, routes, schemes, orders, manifests, invoices..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-96 overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No records matched "{query}".</p>
          ) : (
            results.map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={`${r.category}-${r.id}`}
                  type="button"
                  onClick={() => {
                    navigate(r.path);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-royal-50 dark:hover:bg-slate-800"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{r.label}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{r.sublabel}</p>
                  </div>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {r.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
