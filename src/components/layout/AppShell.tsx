import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { useDistributionStore } from '../../store/useDistributionStore';
import { ROLE_PERMISSIONS } from '../../lib/rules';
import { RoleId } from '../../types/domain';
import { LeoBrandLogo } from './Logo';
import { GlobalSearchModal } from './GlobalSearchModal';
import { ToastContainer } from '../ui/common';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { to: '/catalogue', label: 'Product & Pack Catalogue', short: 'Catalogue', icon: Package, group: 'Operations' },
  { to: '/retailers', label: 'Retailer & Route Registry', short: 'Retailers & Routes', icon: Store, group: 'Operations' },
  { to: '/schemes', label: 'Trade Schemes & Pricing', short: 'Trade Schemes', icon: Tag, group: 'Operations' },
  { to: '/orders', label: 'Field Order Desk', short: 'Order Desk', icon: ClipboardList, group: 'Fulfilment' },
  { to: '/warehouse', label: 'Warehouse & Delivery', short: 'Warehouse', icon: Truck, group: 'Fulfilment' },
  { to: '/collections', label: 'Collections & Claims', short: 'Collections', icon: CreditCard, group: 'Finance' },
  { to: '/reports', label: 'Reports & Analytics', short: 'Reports', icon: BarChart3, group: 'Insights' },
  { to: '/settings', label: 'Settings & Data', short: 'Settings', icon: Settings, group: 'Insights' },
];

export function AppShell() {
  const {
    theme,
    toggleTheme,
    activeRole,
    setActiveRole,
    sidebarCollapsed,
    setSidebarCollapsed,
    setGlobalSearchOpen,
    data,
    markNotificationRead,
    markAllNotificationsRead,
  } = useDistributionStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setRoleMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  const unreadCount = data.notifications.filter((n) => !n.read).length;
  const roleMeta = ROLE_PERMISSIONS[activeRole];

  const groups = Array.from(new Set(NAV_ITEMS.map((i) => i.group)));

  const renderNavLinks = (collapsed: boolean) => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
      {groups.map((grp) => (
        <div key={grp}>
          {!collapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-royal-200/70">
              {grp}
            </div>
          )}
          <div className="space-y-0.5">
            {NAV_ITEMS.filter((i) => i.group === grp).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-citrus-400 text-royal-950 shadow-sm'
                        : 'text-royal-100/90 hover:bg-white/10 hover:text-white'
                    } ${collapsed ? 'justify-center' : ''}`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.short || item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 print:h-auto print:overflow-visible">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden h-full shrink-0 flex-col bg-gradient-to-b from-royal-900 via-royal-900 to-royal-950 text-white transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className={`flex h-16 items-center border-b border-white/10 px-3.5 ${sidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
          <LeoBrandLogo collapsed={sidebarCollapsed} onDark />
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="rounded-lg p-1 text-royal-200 hover:bg-white/10 hover:text-white"
              title="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {renderNavLinks(sidebarCollapsed)}
        <div className="border-t border-white/10 p-3">
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="flex w-full items-center justify-center rounded-lg p-2 text-royal-200 hover:bg-white/10 hover:text-white"
              title="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-lg bg-white/5 p-2.5 text-[11px] text-royal-100/80">
              <div className="font-semibold text-white">{data.settings.companyName}</div>
              <div className="truncate text-royal-200/80">{data.settings.branchName}</div>
              <div className="mt-1.5 flex items-center gap-1 text-[10px] text-citrus-300">
                <ShieldCheck className="h-3 w-3" /> Local Demo Workspace
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative flex w-64 flex-col bg-royal-900 text-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <LeoBrandLogo onDark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-royal-200 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden print:h-auto print:overflow-visible">
        {/* Header */}
        <header className="no-print z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-500 transition hover:border-royal-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 sm:w-72"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden truncate sm:inline">Search SKUs, orders, retailers...</span>
              <span className="sm:hidden">Search</span>
              <kbd className="ml-auto hidden shrink-0 whitespace-nowrap rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:border-slate-700 dark:bg-slate-900 sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleMenuOpen(false);
                }}
                className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-citrus-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Alerts & Queue ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-royal-600 hover:underline dark:text-royal-400"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {data.notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.link) navigate(n.link);
                          setNotifOpen(false);
                        }}
                        className={`block w-full px-3.5 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800 ${
                          !n.read ? 'bg-royal-50/40 dark:bg-royal-950/20' : ''
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Simulated Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-royal-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-royal-700 text-[10px] font-bold text-white">
                  {roleMeta.label.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden text-left sm:block">
                  <div className="leading-tight font-semibold">{roleMeta.label}</div>
                  <div className="text-[10px] leading-tight text-slate-400">Simulated role</div>
                </div>
              </button>

              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">Switch Demo Role</p>
                    <p className="text-[10px] text-slate-500">Frontend simulation — not real auth</p>
                  </div>
                  <div className="p-1.5">
                    {(Object.keys(ROLE_PERMISSIONS) as RoleId[]).map((rid) => {
                      const rm = ROLE_PERMISSIONS[rid];
                      const active = rid === activeRole;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => {
                            setActiveRole(rid);
                            setRoleMenuOpen(false);
                          }}
                          className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition ${
                            active
                              ? 'bg-royal-50 text-royal-800 dark:bg-royal-950/60 dark:text-royal-200'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="text-xs font-semibold">{rm.label}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">{rm.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Independently Scrollable Module Content */}
        <div ref={mainRef} className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden print:overflow-visible">
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
            <Outlet />
          </main>

          {/* Footer */}
          <footer className="no-print mt-auto border-t border-slate-200 bg-white px-6 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>LEO Distribution360</strong> · Demonstration data persisted in browser localStorage · No live payments or GPS tracking
              </span>
              <span>
                Powered by{' '}
                <a href="https://www.legendaryone.in" target="_blank" rel="noreferrer" className="font-medium text-royal-700 hover:underline dark:text-royal-400">
                  Legendary One
                </a>
              </span>
            </div>
          </footer>
        </div>
      </div>

      <GlobalSearchModal />
      <ToastContainer />
    </div>
  );
}
