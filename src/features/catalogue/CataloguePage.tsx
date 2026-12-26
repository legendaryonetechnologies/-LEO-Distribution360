import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  Calculator,
  Download,
  Edit3,
  Eye,
  Package,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import {
  ROLE_PERMISSIONS,
  formatCasesPieces,
  formatDateShort,
  formatINR,
  getProductStockSummary,
} from '../../lib/rules';
import { exportToCSV, exportToExcel } from '../../lib/export';
import { DataTable, ColumnDef } from '../../components/ui/DataTable';
import { Modal, PageHeader, StatusBadge } from '../../components/ui/common';
import { Product, ProductCategory, UnitOfMeasure } from '../../types/domain';

const UNITS: UnitOfMeasure[] = ['Piece', 'Pack', 'Bottle', 'Jar', 'Sachet', 'Box', 'Case'];

export function CataloguePage() {
  const { data, activeRole, saveProduct, archiveProduct, addToast } = useDistributionStore();
  const perms = ROLE_PERMISSIONS[activeRole];
  const navigate = useNavigate();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('Active');
  const [modalOpen, setModalOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formError, setFormError] = useState('');

  // Form fields
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Beverages');
  const [unit, setUnit] = useState<UnitOfMeasure>('Bottle');
  const [caseConversion, setCaseConversion] = useState(24);
  const [mrp, setMrp] = useState(20);
  const [distributorPrice, setDistributorPrice] = useState(14.5);
  const [retailerPrice, setRetailerPrice] = useState(16.2);
  const [taxPct, setTaxPct] = useState(12);
  const [batchTracking, setBatchTracking] = useState(true);
  const [reorderLevelPieces, setReorderLevelPieces] = useState(120);
  const [hsnCode, setHsnCode] = useState('2202');
  const [notes, setNotes] = useState('');

  // Unit Calculator
  const [calcProductId, setCalcProductId] = useState(data.products[0]?.id || '');
  const [calcCases, setCalcCases] = useState(5);
  const [calcLoose, setCalcLoose] = useState(6);

  const openCreate = () => {
    setEditing(null);
    setSku('');
    setName('');
    setBrand('');
    setCategory(data.settings.categories[0] || 'Beverages');
    setUnit('Pack');
    setCaseConversion(24);
    setMrp(50);
    setDistributorPrice(38);
    setRetailerPrice(42);
    setTaxPct(12);
    setBatchTracking(true);
    setReorderLevelPieces(120);
    setHsnCode('1905');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setSku(p.sku);
    setName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setUnit(p.unit);
    setCaseConversion(p.caseConversion);
    setMrp(p.mrp);
    setDistributorPrice(p.distributorPrice);
    setRetailerPrice(p.retailerPrice);
    setTaxPct(p.taxPct);
    setBatchTracking(p.batchTracking);
    setReorderLevelPieces(p.reorderLevelPieces);
    setHsnCode(p.hsnCode);
    setNotes(p.notes || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim() || !brand.trim()) {
      setFormError('SKU, Product Name and Brand are required.');
      return;
    }
    const res = saveProduct({
      id: editing?.id,
      refCode: editing?.refCode,
      sku,
      name,
      brand,
      category,
      unit,
      caseConversion: Number(caseConversion),
      mrp: Number(mrp),
      distributorPrice: Number(distributorPrice),
      retailerPrice: Number(retailerPrice),
      taxPct: Number(taxPct),
      batchTracking,
      reorderLevelPieces: Number(reorderLevelPieces),
      hsnCode,
      status: editing?.status || 'Active',
      notes,
    });
    if (!res.ok) {
      setFormError(res.error || 'Failed to save product.');
      return;
    }
    addToast({ title: editing ? 'SKU updated' : 'SKU created', message: `${name} saved.`, type: 'success' });
    setModalOpen(false);
  };

  const filtered = useMemo(
    () =>
      data.products.filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        return true;
      }),
    [data.products, categoryFilter, statusFilter]
  );

  const exportRows = () =>
    filtered.map((p) => {
      const stock = getProductStockSummary(p.id, data.lots, p.reorderLevelPieces);
      return {
        RefCode: p.refCode,
        SKU: p.sku,
        ProductName: p.name,
        Brand: p.brand,
        Category: p.category,
        Unit: p.unit,
        CaseConversion: p.caseConversion,
        MRP: p.mrp,
        DistributorPrice: p.distributorPrice,
        RetailerPrice: p.retailerPrice,
        GSTPct: p.taxPct,
        AvailablePieces: stock.availablePieces,
        ReservedPieces: stock.reservedPieces,
        BatchTracked: p.batchTracking ? 'Yes' : 'No',
        Status: p.status,
      };
    });

  const columns: ColumnDef<Product>[] = [
    {
      key: 'sku',
      header: 'SKU / Ref',
      sortValue: (p) => p.sku,
      accessor: (p) => (
        <div>
          <div className="font-semibold text-royal-700 dark:text-royal-400">{p.sku}</div>
          <div className="text-[11px] text-slate-400">{p.refCode} · Rev {p.revision}</div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Product & Brand',
      sortValue: (p) => p.name,
      accessor: (p) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{p.name}</div>
          <div className="text-[11px] text-slate-500">{p.brand} · {p.category}</div>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Unit / Case',
      sortValue: (p) => p.caseConversion,
      accessor: (p) => (
        <div className="text-xs">
          <div className="font-medium">{p.unit}</div>
          <div className="text-slate-500">1 cs = {p.caseConversion} pcs</div>
        </div>
      ),
    },
    {
      key: 'mrp',
      header: 'MRP / PTR',
      align: 'right',
      sortValue: (p) => p.mrp,
      accessor: (p) => (
        <div className="text-xs">
          <div className="font-semibold">{formatINR(p.mrp, data.settings.currencySymbol)}</div>
          <div className="text-slate-500">PTR {formatINR(p.retailerPrice, data.settings.currencySymbol)}</div>
        </div>
      ),
    },
    {
      key: 'tax',
      header: 'GST %',
      align: 'right',
      sortValue: (p) => p.taxPct,
      accessor: (p) => <span className="text-xs">{p.taxPct}%</span>,
    },
    {
      key: 'stock',
      header: 'Available Stock',
      align: 'right',
      sortValue: (p) => getProductStockSummary(p.id, data.lots, p.reorderLevelPieces).availablePieces,
      accessor: (p) => {
        const st = getProductStockSummary(p.id, data.lots, p.reorderLevelPieces);
        return (
          <div className="text-xs">
            <div className={`font-semibold ${st.isLowStock ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {st.availablePieces} pcs
            </div>
            <div className="text-slate-500">{formatCasesPieces(st.availablePieces, p.caseConversion)}</div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (p) => p.status,
      accessor: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'updated',
      header: 'Updated',
      sortValue: (p) => p.updatedAt,
      accessor: (p) => <span className="text-xs text-slate-500">{formatDateShort(p.updatedAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      accessor: (p) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/catalogue/${p.id}`)}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-royal-700 dark:hover:bg-slate-800"
            title="View details"
          >
            <Eye className="h-4 w-4" />
          </button>
          {perms.canManageCatalogue && (
            <button
              type="button"
              onClick={() => openEdit(p)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-royal-700 dark:hover:bg-slate-800"
              title="Edit SKU"
            >
              <Edit3 className="h-4 w-4" />
            </button>
          )}
          {perms.canArchive && (
            <button
              type="button"
              onClick={() => archiveProduct(p.id, p.status === 'Archived')}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
              title={p.status === 'Archived' ? 'Restore' : 'Archive'}
            >
              {p.status === 'Archived' ? <RotateCcw className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </button>
          )}
        </div>
      ),
    },
  ];

  const calcProd = data.products.find((p) => p.id === calcProductId) || data.products[0];
  const calcTotalPcs = calcProd ? calcCases * calcProd.caseConversion + calcLoose : 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Product & Pack Catalogue"
        subtitle="Manage SKUs, unit-to-case conversions, channel price lists, GST rates, and batch eligibility."
        actions={
          <>
            <button type="button" className="btn-secondary text-xs" onClick={() => setCalcOpen(true)}>
              <Calculator className="h-3.5 w-3.5" /> Case Converter
            </button>
            {perms.canExport && (
              <>
                <button type="button" className="btn-secondary text-xs" onClick={() => exportToCSV('leo-catalogue.csv', exportRows())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => exportToExcel('leo-catalogue.xlsx', 'Catalogue', exportRows())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {perms.canManageCatalogue && (
              <button type="button" className="btn-primary text-xs" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add SKU
              </button>
            )}
          </>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search SKU, name, brand, ref code..."
        searchFn={(p, q) =>
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.refCode.toLowerCase().includes(q)
        }
        onRowClick={(p) => navigate(`/catalogue/${p.id}`)}
        emptyIcon={<Package className="h-5 w-5" />}
        filterBar={
          <>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Categories</option>
              {data.settings.categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="Active">Active Only</option>
              <option value="Archived">Archived</option>
              <option value="all">All Statuses</option>
            </select>
          </>
        }
      />

      {/* Create / Edit SKU Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit SKU: ${editing.sku}` : 'Create New Product SKU'}
        subtitle="Price updates apply to future orders; existing orders preserve saved price snapshots."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="sku-form" className="btn-primary">{editing ? 'Save Changes' : 'Create SKU'}</button>
          </>
        }
      >
        <form id="sku-form" onSubmit={handleSave} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {formError && (
            <div className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div>
            <label className="label-text">SKU Code *</label>
            <input className="input-field" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. KVN-MNG-500" required />
          </div>
          <div>
            <label className="label-text">Brand *</label>
            <input className="input-field" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Kaveri Foods" required />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Product Name *</label>
            <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full pack description" required />
          </div>
          <div>
            <label className="label-text">Category</label>
            <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
              {data.settings.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Base Unit</label>
            <select className="input-field" value={unit} onChange={(e) => setUnit(e.target.value as UnitOfMeasure)}>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Case Conversion (pcs per case) *</label>
            <input type="number" min={1} className="input-field" value={caseConversion} onChange={(e) => setCaseConversion(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">Reorder Level (pcs)</label>
            <input type="number" min={0} className="input-field" value={reorderLevelPieces} onChange={(e) => setReorderLevelPieces(Number(e.target.value))} />
          </div>
          <div>
            <label className="label-text">MRP per Base Unit (₹)</label>
            <input type="number" min={0} step="0.01" className="input-field" value={mrp} onChange={(e) => setMrp(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">Distributor Price (₹)</label>
            <input type="number" min={0} step="0.01" className="input-field" value={distributorPrice} onChange={(e) => setDistributorPrice(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">Retailer Price / PTR (₹)</label>
            <input type="number" min={0} step="0.01" className="input-field" value={retailerPrice} onChange={(e) => setRetailerPrice(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">GST / Tax (%)</label>
            <input type="number" min={0} max={28} step="0.5" className="input-field" value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} required />
          </div>
          <div>
            <label className="label-text">HSN Code</label>
            <input className="input-field" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input id="batch-track" type="checkbox" checked={batchTracking} onChange={(e) => setBatchTracking(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-royal-600" />
            <label htmlFor="batch-track" className="text-sm text-slate-700 dark:text-slate-300">Enable Lot / Batch Tracking</label>
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Notes</label>
            <textarea rows={2} className="input-field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Pack handling or scheme eligibility notes" />
          </div>
        </form>
      </Modal>

      {/* Case Converter Utility Modal */}
      <Modal open={calcOpen} onClose={() => setCalcOpen(false)} title="Unit & Case Conversion Calculator" size="sm">
        {calcProd && (
          <div className="space-y-4">
            <div>
              <label className="label-text">Select Product SKU</label>
              <select className="input-field" value={calcProductId} onChange={(e) => setCalcProductId(e.target.value)}>
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} — {p.name} (1 cs = {p.caseConversion} pcs)</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Cases</label>
                <input type="number" min={0} className="input-field" value={calcCases} onChange={(e) => setCalcCases(Math.max(0, Number(e.target.value)))} />
              </div>
              <div>
                <label className="label-text">Loose {calcProd.unit}s</label>
                <input type="number" min={0} className="input-field" value={calcLoose} onChange={(e) => setCalcLoose(Math.max(0, Number(e.target.value)))} />
              </div>
            </div>
            <div className="rounded-xl bg-royal-50 p-4 dark:bg-royal-950/40">
              <div className="text-xs font-medium text-royal-700 dark:text-royal-300">Calculated Totals</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{calcTotalPcs} {calcProd.unit}s</div>
              <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between"><span>MRP Value:</span><strong>{formatINR(calcTotalPcs * calcProd.mrp, data.settings.currencySymbol)}</strong></div>
                <div className="flex justify-between"><span>Retailer PTR Value (pre-tax):</span><strong>{formatINR(calcTotalPcs * calcProd.retailerPrice, data.settings.currencySymbol)}</strong></div>
                <div className="flex justify-between"><span>Estimated GST ({calcProd.taxPct}%):</span><strong>{formatINR((calcTotalPcs * calcProd.retailerPrice * calcProd.taxPct) / 100, data.settings.currencySymbol)}</strong></div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
