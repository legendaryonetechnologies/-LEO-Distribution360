import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { CataloguePage } from './features/catalogue/CataloguePage';
import { ProductDetailPage } from './features/catalogue/ProductDetailPage';
import { RetailersPage } from './features/retailers/RetailersPage';
import { RetailerDetailPage } from './features/retailers/RetailerDetailPage';
import { SchemesPage } from './features/schemes/SchemesPage';
import { SchemeDetailPage } from './features/schemes/SchemeDetailPage';
import { OrdersPage } from './features/orders/OrdersPage';
import { OrderDetailPage } from './features/orders/OrderDetailPage';
import { WarehousePage } from './features/warehouse/WarehousePage';
import { DispatchDetailPage } from './features/warehouse/DispatchDetailPage';
import { CollectionsPage } from './features/collections/CollectionsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { SettingsPage } from './features/settings/SettingsPage';

export function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="catalogue" element={<CataloguePage />} />
          <Route path="catalogue/:id" element={<ProductDetailPage />} />
          <Route path="retailers" element={<RetailersPage />} />
          <Route path="retailers/:id" element={<RetailerDetailPage />} />
          <Route path="schemes" element={<SchemesPage />} />
          <Route path="schemes/:id" element={<SchemeDetailPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="warehouse" element={<WarehousePage />} />
          <Route path="warehouse/:id" element={<DispatchDetailPage />} />
          <Route path="collections" element={<CollectionsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
