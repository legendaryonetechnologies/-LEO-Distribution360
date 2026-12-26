import { describe, expect, it } from 'vitest';
import {
  calculateLineAmounts,
  evaluateTradeScheme,
  findBestScheme,
  formatCasesPieces,
  getAgeingBucket,
  getProductStockSummary,
  getRetailerCreditSummary,
  toBasePieces,
  validateBackupIntegrity,
} from '../rules';
import { createSeedData } from '../../data/seed';

describe('LEO Distribution360 Domain Rules', () => {
  it('converts cases and loose pieces accurately', () => {
    expect(toBasePieces(3, 6, 24)).toBe(78);
    expect(formatCasesPieces(78, 24)).toBe('3 cs + 6 pcs');
    expect(formatCasesPieces(48, 24)).toBe('2 cs');
    expect(formatCasesPieces(5, 24)).toBe('5 pcs');
  });

  it('calculates line totals with GST and discount accurately', () => {
    const res = calculateLineAmounts({
      totalPieces: 100,
      unitPrice: 10,
      taxPct: 18,
      discountAmount: 50,
    });
    expect(res.gross).toBe(1000);
    expect(res.taxableAmount).toBe(950);
    expect(res.taxAmount).toBe(171);
    expect(res.lineTotal).toBe(1121);
  });

  it('evaluates trade scheme eligibility and picks best value', () => {
    const data = createSeedData();
    const mangoScheme = data.schemes.find((s) => s.id === 'sch-1')!;
    const evalOk = evaluateTradeScheme(mangoScheme, {
      productId: 'prd-1',
      retailerChannel: 'Kirana',
      quantityPieces: 48,
      unitPrice: 16.2,
      asOfDate: new Date().toISOString().slice(0, 10),
    });
    expect(evalOk.eligible).toBe(true);
    expect(evalOk.freePieces).toBe(4);

    const evalLow = evaluateTradeScheme(mangoScheme, {
      productId: 'prd-1',
      retailerChannel: 'Kirana',
      quantityPieces: 10,
      unitPrice: 16.2,
      asOfDate: new Date().toISOString().slice(0, 10),
    });
    expect(evalLow.eligible).toBe(false);

    const best = findBestScheme(data.schemes, {
      productId: 'prd-1',
      retailerChannel: 'Supermarket',
      quantityPieces: 48,
      unitPrice: 15.8,
      asOfDate: new Date().toISOString().slice(0, 10),
    });
    expect(best?.scheme.refCode).toBe('SCH-3001');
  });

  it('reconciles stock accurately across recorded, reserved, dispatched, returned and damaged', () => {
    const data = createSeedData();
    const summary = getProductStockSummary('prd-1', data.lots, 240);
    // lot-1: 720 + 12 - 120 - 96 - 0 - 4 = 512; lot-2: 480 => total 992
    expect(summary.recordedPieces).toBe(1200);
    expect(summary.reservedPieces).toBe(120);
    expect(summary.dispatchedPieces).toBe(96);
    expect(summary.returnedSaleablePieces).toBe(12);
    expect(summary.damagedPieces).toBe(4);
    expect(summary.availablePieces).toBe(992);
    expect(summary.isLowStock).toBe(false);
  });

  it('blocks credit-hold retailers accurately', () => {
    const data = createSeedData();
    const held = data.retailers.find((r) => r.status === 'Credit Hold')!;
    const summary = getRetailerCreditSummary(held, data.invoices, data.orders, 80, 1000);
    expect(summary.status).toBe('Blocked');
    expect(summary.overdueAmount).toBeGreaterThan(0);
  });

  it('classifies invoice ageing buckets correctly', () => {
    expect(getAgeingBucket('2026-12-26', '2026-12-20')).toBe('Current');
    expect(getAgeingBucket('2026-12-10', '2026-12-20')).toBe('1-15 Days');
    expect(getAgeingBucket('2026-11-28', '2026-12-20')).toBe('16-30 Days');
    expect(getAgeingBucket('2026-11-01', '2026-12-20')).toBe('31-60 Days');
    expect(getAgeingBucket('2026-09-01', '2026-12-20')).toBe('60+ Days');
  });

  it('validates seed backup JSON integrity and rejects broken foreign keys', () => {
    const seed = createSeedData();
    expect(validateBackupIntegrity(seed).valid).toBe(true);

    const broken = {
      ...seed,
      retailers: [{ ...seed.retailers[0], routeId: 'missing-route-id' }],
    };
    const res = validateBackupIntegrity(broken);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});
