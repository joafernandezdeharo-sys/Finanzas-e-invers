import { describe, expect, it } from 'vitest';
import { attachSavings, flowKind, summarize } from '../lib/flows';
import { separatedSavings } from '../lib/accounts';
import { normalize } from '../store/AppStore';
import type { Transaction } from '../types';

const tx = (p: Partial<Transaction>): Transaction => ({ id: Math.random().toString(36), date: '2026-12-01', type: 'gasto', amount: 0, currency: 'ARS', category: 'Otros gastos', description: '', account: 'Banco', ...p });

describe('categoría Ahorro', () => {
  const month = [
    tx({ type: 'ingreso', amount: 1_000_000, category: 'Sueldo' }),
    tx({ amount: 300_000, category: 'Supermercado' }),
    tx({ amount: 200_000, category: 'Ahorro' }),
    tx({ type: 'ingreso', amount: 50_000, category: 'Retiro de ahorro' }),
    tx({ amount: 99_999, category: 'Transferencia entre cuentas', internal: true }),
  ];

  it('clasifica cada movimiento', () => {
    expect(month.map(flowKind)).toEqual(['ingreso', 'gasto', 'ahorro', 'ahorro', 'interna']);
  });

  it('el ahorro se resta de lo disponible pero no es un gasto', () => {
    const s = summarize(month, (t) => t.amount);
    expect(s).toEqual({ income: 1_000_000, expense: 300_000, saved: 150_000, available: 550_000 });
  });

  it('un ahorro importado o fijo genera su aporte en la sección Ahorro', () => {
    let n = 0;
    const { txs, savings } = attachSavings(month, () => `s${++n}`);
    expect(savings).toHaveLength(2);
    expect(savings.map((s) => s.amount)).toEqual([200_000, -50_000]);
    expect(txs[2].linkId).toBe('s1');
    expect(txs[3].linkId).toBe('s2');
    expect(txs[1].linkId).toBeUndefined();
    // el ahorro que salió de una cuenta se cuenta aparte en el patrimonio
    expect(separatedSavings(savings, txs).map((s) => s.id)).toEqual(['s1', 's2']);
  });
});

describe('actualización de datos guardados', () => {
  const old = {
    version: 1,
    transactions: [tx({ amount: 1234, category: 'Supermercado', description: 'mío' })],
    goals: [], savings: [], dollarOps: [], investments: [], imports: [], recurring: [],
    settings: { userName: 'Joa', incomeCategories: ['Sueldo'], expenseCategories: ['Supermercado', 'Mi categoría'] },
  };

  it('agrega Ahorro y Retiro de ahorro sin tocar los datos ni las categorías del usuario', () => {
    const d = normalize(old);
    expect(d.version).toBe(2);
    expect(d.settings.expenseCategories).toEqual(['Ahorro', 'Supermercado', 'Mi categoría']);
    expect(d.settings.incomeCategories).toEqual(['Sueldo', 'Retiro de ahorro']);
    expect(d.settings.userName).toBe('Joa');
    expect(d.transactions).toEqual(old.transactions);
  });

  it('no vuelve a agregarlas si el usuario ya está en la versión nueva y las quitó', () => {
    const d = normalize({ ...old, version: 2 });
    expect(d.settings.expenseCategories).toEqual(['Supermercado', 'Mi categoría']);
  });
});
