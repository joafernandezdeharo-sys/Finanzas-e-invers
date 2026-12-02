import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/AppStore';
import { useLive } from '../store/LiveData';
import { Card, Empty, MonthPicker, Stat } from '../components/ui';
import { TxForm } from '../components/TxForm';
import { IconPlus } from '../components/Icons';
import { RealTermsToggle, useFlowNote } from '../components/RealTerms';
import { Legend, MoneyTooltip, axisMoney, useThemeColors } from '../components/charts';
import { addMonths, currentMonth, todayISO, formatDate, formatMoney, formatPct, lastMonths, monthKey, monthLabel, sum } from '../lib/util';
import { valueInvestment } from '../lib/portfolio';
import { accountBalances, unlinkedUsd } from '../lib/accounts';
import { installmentPlans, installmentSchedule } from '../lib/installments';
import { upcomingThisMonth } from '../lib/recurring';
import type { TxType } from '../types';

export default function Dashboard() {
  const { data } = useStore();
  const { settings, transactions, savings, investments, goals, dollarOps } = data;
  const live = useLive();
  const { toDisplay, flow, rate } = live;
  const colors = useThemeColors();
  const note = useFlowNote();
  const cur = settings.displayCurrency;
  const [month, setMonth] = useState(currentMonth());
  const [adding, setAdding] = useState<TxType | null>(null);

  const monthTx = transactions.filter((t) => monthKey(t.date) === month && !t.internal);
  const monthName = monthLabel(month, true).split(' ')[0].toLowerCase();
  const isCurrent = month === currentMonth();
  const income = sum(monthTx.filter((t) => t.type === 'ingreso').map((t) => flow(t.amount, t.currency, t.date)));
  const expense = sum(monthTx.filter((t) => t.type === 'gasto').map((t) => flow(t.amount, t.currency, t.date)));
  const balance = income - expense;

  const savingsTotal = sum(savings.map((s) => toDisplay(s.amount, s.currency)));
  const valuations = investments.map((i) => valueInvestment(i, live.quotes[i.id], cur, rate, live.rateOn));
  const invTotal = sum(valuations.map((v) => v.value));
  const invPnl = sum(valuations.map((v) => v.pnl));
  const invCost = sum(valuations.map((v) => v.cost));
  const usdHeld = sum(dollarOps.map((o) => (o.operation === 'compra' ? o.usdAmount : -o.usdAmount)));
  // patrimonio: cuentas + dólares sin cuenta + inversiones (las metas de ahorro ya están dentro de las cuentas)
  const accounts = accountBalances(settings.accounts, settings.accountInfo, transactions);
  const netWorth = sum(accounts.map((a) => toDisplay(a.balances.ARS, 'ARS') + toDisplay(a.balances.USD, 'USD'))) + toDisplay(unlinkedUsd(dollarOps), 'USD') + invTotal;
  const plans = installmentPlans(transactions);
  const nextMonth = addMonths(currentMonth(), 1);
  const nextCuotas = installmentSchedule(plans, nextMonth, 1)[0];
  const nextCuotasValue = toDisplay(nextCuotas.ARS, 'ARS') + toDisplay(nextCuotas.USD, 'USD');
  const upcoming = month === currentMonth() ? upcomingThisMonth(data.recurring, transactions, todayISO()) : [];
  const upOut = sum(upcoming.filter((r) => r.type === 'gasto').map((r) => toDisplay(r.amount, r.currency)));
  const upIn = sum(upcoming.filter((r) => r.type === 'ingreso').map((r) => toDisplay(r.amount, r.currency)));

  const series = useMemo(() => lastMonths(12, month).map((m) => {
    const tx = transactions.filter((t) => monthKey(t.date) === m && !t.internal);
    return {
      month: m,
      Ingresos: sum(tx.filter((t) => t.type === 'ingreso').map((t) => flow(t.amount, t.currency, t.date))),
      Gastos: sum(tx.filter((t) => t.type === 'gasto').map((t) => flow(t.amount, t.currency, t.date))),
    };
  }), [transactions, month, flow]);

  const topCats = useMemo(() => {
    const m = new Map<string, number>();
    monthTx.filter((t) => t.type === 'gasto').forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + flow(t.amount, t.currency, t.date)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [monthTx, flow]);

  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const budget = settings.monthlyBudget;
  const hasAny = transactions.length + savings.length + investments.length + dollarOps.length > 0;

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        {settings.userName && <p className="hero-kicker">Hola, {settings.userName}.</p>}
        <h1 id="hero-title" className="hero-figure">
          {!monthTx.length
            ? `Todavía no hay movimientos en ${monthName}.`
            : balance >= 0
              ? <>{isCurrent ? `En ${monthName}, por ahora te sobran` : `En ${monthName} te sobraron`} <span className="num">{formatMoney(balance, cur)}</span></>
              : <>{isCurrent ? `En ${monthName}, por ahora gastaste` : `En ${monthName} gastaste`} <span className="num">{formatMoney(-balance, cur)}</span> más de lo que entró</>}
        </h1>
        {monthTx.length > 0 && (
          <p className="hero-sub">
            Entraron {formatMoney(income, cur)} y salieron {formatMoney(expense, cur)}.{' '}
            {cur === 'USD' ? 'Todo en dólares, con la cotización de cada día.' : live.realTerms ? 'En pesos de hoy, ajustados por inflación.' : 'Lo cargado en dólares se pasa a pesos con la cotización de cada día.'}
          </p>
        )}
        <div className="hero-tools">
          <button className="btn btn-primary" onClick={() => setAdding('gasto')}><IconPlus width={16} />Cargar gasto</button>
          <button className="btn" onClick={() => setAdding('ingreso')}><IconPlus width={16} />Cargar ingreso</button>
          <MonthPicker value={month} onChange={(m) => setMonth(m || currentMonth())} months={transactions.map((t) => monthKey(t.date))} allowAll={false} />
          <RealTermsToggle />
        </div>
      </section>

      {!hasAny && (
        <div className="alert">
          Para empezar, cargá un gasto o un ingreso, o importá un resumen de tu banco desde <Link to="/importar">Importar resúmenes</Link>. Si querés ver cómo funciona antes, cargá datos de ejemplo en <Link to="/configuracion">Configuración</Link>.
        </div>
      )}

      <div className="grid grid-4">
        <Stat label="Parte que ahorrás" value={income ? `${Math.round((balance / income) * 100)}%` : '—'} tone={balance >= 0 ? 'good' : 'bad'}
          sub={income ? 'de lo que entró este mes' : 'Sin ingresos cargados este mes'} />
        <Stat label="Patrimonio neto" value={formatMoney(netWorth, cur)} sub={<Link to="/patrimonio">Cuentas, dólares e inversiones</Link>} />
        <Stat label="Inversiones" value={formatMoney(invTotal, cur)}
          sub={<span className={invPnl >= 0 ? 'good' : 'bad'}>{formatMoney(invPnl, cur)} ({formatPct(invCost ? (invPnl / invCost) * 100 : 0)})</span>} />
        <Stat label="Dólares comprados" value={formatMoney(usdHeld, 'USD')}
          sub={<>≈ {formatMoney(usdHeld * live.rateFor(settings.rateKind, 'compra'), 'ARS', { decimals: 0 })} hoy</>} />
      </div>

      {(upcoming.length > 0 || nextCuotasValue > 0 || savingsTotal !== 0) && (
        <section aria-labelledby="lo-que-viene">
          <h2 id="lo-que-viene" className="band-title">Lo que viene</h2>
          <div className="grid grid-3">
            {upcoming.length > 0 && (
              <Stat
                label="Fijos que faltan este mes"
                value={formatMoney(upOut, cur)}
                sub={<>{upcoming.map((r) => r.description).slice(0, 3).join(', ')}{upcoming.length > 3 ? ' y más' : ''}{upIn > 0 ? `. Además vas a cobrar ${formatMoney(upIn, cur)}` : ''}. <Link to="/presupuesto">Ver fijos</Link></>}
              />
            )}
            {nextCuotasValue > 0 && (
              <Stat
                label={`Cuotas de ${monthLabel(nextMonth, true).toLowerCase()}`}
                value={formatMoney(nextCuotasValue, cur)}
                sub={<>{plans.length === 1 ? 'De 1 compra en cuotas.' : `De ${plans.length} compras en cuotas.`} <Link to="/presupuesto">Ver cuotas</Link></>}
              />
            )}
            {savingsTotal !== 0 && (
              <Stat
                label="Apartado para metas"
                value={formatMoney(savingsTotal, cur)}
                sub={<>Ya está dentro de tu patrimonio. <Link to="/ahorro">{goals.length === 1 ? 'Ver la meta' : `Ver las ${goals.length} metas`}</Link></>}
              />
            )}
          </div>
        </section>
      )}

      {budget > 0 && (
        <Card title="Presupuesto mensual" subtitle={`${formatMoney(expense, cur)} de ${formatMoney(budget, cur)}`}>
          <div className="progress"><div style={{ width: `${Math.min(100, (expense / budget) * 100)}%`, background: expense > budget ? 'var(--bad)' : undefined }} /></div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            {expense > budget ? `Te pasaste por ${formatMoney(expense - budget, cur)}` : `Te quedan ${formatMoney(budget - expense, cur)} para gastar este mes`}
          </p>
        </Card>
      )}

      <div className="grid grid-3">
        <Card title="Ingresos vs. gastos" subtitle={`Últimos 12 meses · ${note}`} className="span-2" actions={<Legend items={[{ label: 'Ingresos', color: colors.series[0] }, { label: 'Gastos', color: colors.series[1] }]} />}>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={series} barGap={2} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke={colors.grid} />
                <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={axisMoney(cur)} axisLine={false} tickLine={false} width={70} />
                <Tooltip cursor={{ fill: colors.grid, opacity: 0.4 }} content={<MoneyTooltip currency={cur} labelFormatter={(m) => monthLabel(m, true)} />} />
                <Bar dataKey="Ingresos" fill={colors.series[0]} radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="Gastos" fill={colors.series[1]} radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Mayores gastos del mes">
          {topCats.length ? (
            <div className="list">
              {topCats.map(([cat, v]) => (
                <div key={cat} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{cat}</span><b className="num">{formatMoney(v, cur)}</b>
                  </div>
                  <div className="progress"><div style={{ width: `${(v / topCats[0][1]) * 100}%`, background: colors.series[1] }} /></div>
                </div>
              ))}
            </div>
          ) : <Empty title="Sin gastos este mes" />}
        </Card>
      </div>

      <div className="grid grid-2">
        <Card title="Últimos movimientos" actions={<Link to="/movimientos" className="small">Ver todos</Link>}>
          {recent.length ? (
            <div className="list">
              {recent.map((t) => (
                <div key={t.id} className="list-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div>{t.description || t.category}</div>
                    <div className="small muted">{formatDate(t.date)} · {t.category} · {t.account}</div>
                  </div>
                  <b className={`num ${t.internal ? 'muted' : t.type === 'ingreso' ? 'good' : ''}`} title={t.internal ? 'Entre tus cuentas: no cuenta como ingreso ni gasto' : undefined}>{t.type === 'ingreso' ? '+' : '−'}{formatMoney(t.amount, t.currency)}</b>
                </div>
              ))}
            </div>
          ) : <Empty title="Todavía no cargaste movimientos" />}
        </Card>
        <Card title="Metas de ahorro" actions={<Link to="/ahorro" className="small">Ir a Ahorro</Link>}>
          {goals.length ? (
            <div className="list">
              {goals.slice(0, 5).map((g) => {
                const saved = sum(savings.filter((s) => s.goalId === g.id).map((s) => live.toDisplay(s.amount, s.currency)));
                const target = toDisplay(g.target, g.currency);
                const pct = target ? Math.min(100, (saved / target) * 100) : 0;
                return (
                  <div key={g.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span>{g.name}</span><span className="num small muted">{formatMoney(saved, cur)} / {formatMoney(target, cur)}</span>
                    </div>
                    <div className="progress"><div style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          ) : <Empty title="No tenés metas todavía">Creá una en la sección Ahorro.</Empty>}
        </Card>
      </div>

      {adding && <TxForm defaultType={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
