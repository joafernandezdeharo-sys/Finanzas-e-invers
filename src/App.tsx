import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from './store/AppStore';
import { useLive } from './store/LiveData';
import { CurrencyToggle } from './components/ui';
import { IconChart, IconDollar, IconBell, IconGlobe, IconHistory, IconTarget, IconWallet, IconHome, IconInfo, IconList, IconMenu, IconNews, IconPiggy, IconRefresh, IconSettings, IconUpload } from './components/Icons';
import { dollarLabel } from './lib/defaults';
import { formatMoney, formatNumber } from './lib/util';
import Dashboard from './pages/Dashboard';
import Movimientos from './pages/Movimientos';
import Ahorro from './pages/Ahorro';
import Dolar from './pages/Dolar';
import Inversiones from './pages/Inversiones';
import Noticias from './pages/Noticias';
import Configuracion from './pages/Configuracion';
import Importar from './pages/Importar';
import Historial from './pages/Historial';
import Mercado from './pages/Mercado';
import Fuentes from './pages/Fuentes';
import Patrimonio from './pages/Patrimonio';
import Presupuesto from './pages/Presupuesto';
import Alertas from './pages/Alertas';
import { Watcher } from './components/Watcher';
import { LockGate } from './components/LockGate';
import { SyncManager } from './components/SyncManager';
import { BackupReminder } from './components/BackupReminder';
import logo from './assets/logo.svg';

const NAV: { title?: string; items: { to: string; label: string; icon: typeof IconHome }[] }[] = [
  {
    items: [
      { to: '/', label: 'Resumen', icon: IconHome },
    ],
  },
  {
    title: 'Día a día',
    items: [
      { to: '/movimientos', label: 'Ingresos y gastos', icon: IconList },
      { to: '/importar', label: 'Importar resúmenes', icon: IconUpload },
      { to: '/presupuesto', label: 'Presupuesto y fijos', icon: IconTarget },
      { to: '/historial', label: 'Historial', icon: IconHistory },
    ],
  },
  {
    title: 'Lo que tengo',
    items: [
      { to: '/patrimonio', label: 'Patrimonio', icon: IconWallet },
      { to: '/ahorro', label: 'Ahorro', icon: IconPiggy },
      { to: '/dolar', label: 'Dólar', icon: IconDollar },
      { to: '/inversiones', label: 'Inversiones', icon: IconChart },
    ],
  },
  {
    title: 'Mercado',
    items: [
      { to: '/mercado', label: 'Mercado', icon: IconGlobe },
      { to: '/noticias', label: 'Noticias', icon: IconNews },
      { to: '/alertas', label: 'Alertas', icon: IconBell },
      { to: '/fuentes', label: 'Fuentes de datos', icon: IconInfo },
    ],
  },
  {
    items: [
      { to: '/configuracion', label: 'Configuración', icon: IconSettings },
    ],
  },
];

const TICKER_KINDS = ['oficial', 'blue', 'bolsa', 'contadoconliqui', 'mayorista', 'cripto', 'tarjeta'] as const;

export default function App() {
  const { data, setSettings, storageError } = useStore();
  const { settings } = data;
  const live = useLive();
  const [menuOpen, setMenuOpen] = useState(false);
  const [conflict, setConflict] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  return (
    <LockGate>
    <SyncManager onConflict={() => setConflict(true)} />
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand"><img src={logo} alt="" />Mis Finanzas</div>
        <nav className="nav-scroll">
          {NAV.map((g, i) => (
            <div key={i} className="nav-group">
              {g.title && <div className="nav-title">{g.title}</div>}
              {g.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Icon />{label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          Tus datos se guardan en este dispositivo. Activá la sincronización o hacé backups desde Configuración.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn-icon menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Menú"><IconMenu /></button>
          <div className="board" role="table" aria-label="Cotizaciones del dólar en pesos">
            {live.dollars.length === 0 ? (
              <span className="board-label">{live.dollarsError ? 'Sin conexión con DolarAPI' : 'Cargando cotizaciones…'}</span>
            ) : (
              <div className="board-grid">
                <div className="board-col" role="row">
                  <span className="board-label" aria-hidden />
                  <span className="board-label" role="rowheader">Compra</span>
                  <span className="board-label" role="rowheader">Venta</span>
                </div>
                {TICKER_KINDS.map((k) => {
                  const q = live.dollars.find((d) => d.casa === k);
                  if (!q) return null;
                  return (
                    <div key={k} className="board-col" role="row" title={`${dollarLabel(k)}: compra ${formatMoney(q.compra ?? 0, 'ARS')}, venta ${formatMoney(q.venta ?? 0, 'ARS')}`}>
                      <span className="board-name" role="columnheader">{dollarLabel(k)}</span>
                      <span className="board-num" role="cell">{q.compra ? formatNumber(q.compra, 0) : '—'}</span>
                      <span className="board-num sell" role="cell">{q.venta ? formatNumber(q.venta, 0) : '—'}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="board-meta">
            {live.dollarsUpdated && <><span className="live-dot" aria-hidden /><span>{live.dollarsUpdated.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span></>}
            <button className="btn-icon" onClick={live.refresh} aria-label="Actualizar cotizaciones" title="Actualizar cotizaciones">
              <IconRefresh style={live.loading ? { animation: 'spin 1s linear infinite' } : undefined} />
            </button>
          </div>
          <CurrencyToggle value={settings.displayCurrency} onChange={(c) => setSettings({ displayCurrency: c })} />
        </header>

        <main className="content">
          {storageError && <div className="alert bad">{storageError}</div>}
          {conflict && (
            <div className="alert warn-box">
              Este dispositivo y otro tenían cambios distintos: se usó la versión más reciente. La otra quedó guardada como copia en Configuración → Sincronización.{' '}
              <button className="btn btn-sm" onClick={() => setConflict(false)}>Entendido</button>
            </div>
          )}
          <BackupReminder />
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/movimientos" element={<Movimientos />} />
            <Route path="/importar" element={<Importar />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/ahorro" element={<Ahorro />} />
            <Route path="/dolar" element={<Dolar />} />
            <Route path="/inversiones" element={<Inversiones />} />
            <Route path="/mercado" element={<Mercado />} />
            <Route path="/fuentes" element={<Fuentes />} />
            <Route path="/patrimonio" element={<Patrimonio />} />
            <Route path="/presupuesto" element={<Presupuesto />} />
            <Route path="/alertas" element={<Alertas />} />
            <Route path="/noticias" element={<Noticias />} />
            <Route path="/configuracion" element={<Configuracion />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </main>
      </div>
      <Watcher />
      {menuOpen && <div className="modal-backdrop" style={{ zIndex: 30, background: 'rgb(0 0 0 / .3)' }} onClick={() => setMenuOpen(false)} />}
    </div>
    </LockGate>
  );
}
