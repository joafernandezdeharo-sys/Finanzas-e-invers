import type { SavingsMovement, Transaction } from '../types';

/** Categoría de gasto para la plata que se separa para ahorrar */
export const SAVINGS_CATEGORY = 'Ahorro';
/** Categoría de ingreso para la plata que vuelve del ahorro para usarla */
export const SAVINGS_WITHDRAW_CATEGORY = 'Retiro de ahorro';

export type FlowKind = 'ingreso' | 'gasto' | 'ahorro' | 'interna';

type TxLike = Pick<Transaction, 'type' | 'category' | 'internal'>;

/**
 * Cómo cuenta un movimiento en los totales:
 * - ingreso / gasto: plata que entra o que se consume
 * - ahorro: plata que se separa para ahorrar (o que vuelve del ahorro): no es consumo, pero sí deja de estar disponible
 * - interna: pase entre cuentas propias, no cuenta
 */
export function flowKind(t: TxLike): FlowKind {
  if (t.internal) return 'interna';
  if (t.type === 'gasto' && t.category === SAVINGS_CATEGORY) return 'ahorro';
  if (t.type === 'ingreso' && t.category === SAVINGS_WITHDRAW_CATEGORY) return 'ahorro';
  return t.type;
}

export const isSavingsTx = (t: TxLike) => flowKind(t) === 'ahorro';

export interface FlowSummary {
  income: number; // lo que entró (sin retiros de ahorro ni pases entre cuentas)
  expense: number; // lo que se gastó (sin ahorro ni pases entre cuentas)
  saved: number; // lo separado para ahorro, neto de retiros
  available: number; // lo que queda para moverse: ingresos − gastos − ahorro
}

/** Totales de un conjunto de movimientos; `value` convierte cada monto a la moneda que se muestra */
export function summarize<T extends TxLike>(txs: T[], value: (t: T) => number): FlowSummary {
  let income = 0, expense = 0, saved = 0;
  for (const t of txs) {
    const k = flowKind(t);
    if (k === 'interna') continue;
    const v = value(t);
    if (k === 'ingreso') income += v;
    else if (k === 'gasto') expense += v;
    else saved += t.type === 'gasto' ? v : -v;
  }
  return { income, expense, saved, available: income - expense - saved };
}

/**
 * Para movimientos de ahorro que todavía no tienen su aporte en la sección Ahorro (importados o fijos),
 * crea el aporte (o retiro) y los vincula: así se ven en Ahorro y se borran juntos.
 */
export function attachSavings<T extends Transaction>(txs: T[], makeId: () => string, goalId = ''): { txs: T[]; savings: SavingsMovement[] } {
  const savings: SavingsMovement[] = [];
  const out = txs.map((t) => {
    if (!isSavingsTx(t) || t.linkId) return t;
    const id = makeId();
    savings.push({
      id, goalId, date: t.date, currency: t.currency,
      amount: t.type === 'gasto' ? t.amount : -t.amount,
      note: t.description || (t.type === 'gasto' ? 'Desde Ingresos y gastos' : 'Retiro para gastos'),
    });
    return { ...t, linkId: id };
  });
  return { txs: out, savings };
}
