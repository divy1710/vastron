import { createBrowserRouter, Navigate } from 'react-router-dom';
import WelcomePage from '@/pages/WelcomePage';
import LoginPage from '@/features/auth/pages/LoginPage';
import AuthenticatedHomePage from '@/pages/AuthenticatedHomePage';
import YarnMasterPage from '@/features/yarn/pages/YarnMasterPage';
import FabricMasterPage from '@/features/fabric/pages/FabricMasterPage';
import { BeamMasterPage } from '@/features/beam/pages/BeamMasterPage';
import { MachineListPage } from '@/features/machine/pages/MachineListPage';
import { MachineDetailPage } from '@/features/machine/pages/MachineDetailPage';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import NotFoundPage from '@/pages/NotFoundPage';
import ProtectedRoute from '@/features/auth/components/ProtectedRoute';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import type { ModuleKey } from '@/types/modules';
import { FabricDefectListPage } from '@/features/fabric-defect/pages/FabricDefectListPage';
import { FabricDefectFormPage } from '@/features/fabric-defect/pages/FabricDefectFormPage';
import { FabricDefectDetailPage } from '@/features/fabric-defect/pages/FabricDefectDetailPage';
import { FabricCostingPage } from '@/features/fabric-costing/pages/FabricCostingPage';

import { ProductionSheetPage } from '@/features/production/pages/ProductionSheetPage';
import { ProductionAnalysisPage } from '@/features/analytics/pages/ProductionAnalysisPage';
import { MachineAnalyticsPage } from '@/features/analytics/pages/MachineAnalyticsPage';
import { FabricQualityAnalyticsPage } from '@/features/analytics/pages/FabricQualityAnalyticsPage';
import { MachinePerformancePage } from '@/features/analytics/pages/MachinePerformancePage';
import { EfficiencyAnalyticsPage } from '@/features/analytics/pages/EfficiencyAnalyticsPage';
import SettingsPage from '@/features/settings/pages/SettingsPage';

// Payroll & Attendance
import { PayrollLayout } from '@/features/payroll/layouts/PayrollLayout';
import { EmployeeListPage } from '@/features/payroll/pages/EmployeeListPage';
import { DailyAttendanceSheetPage } from '@/features/payroll/pages/DailyAttendanceSheetPage';
import { AttendanceHistoryPage } from '@/features/payroll/pages/AttendanceHistoryPage';
import { IndividualAttendanceReportPage } from '@/features/payroll/pages/IndividualAttendanceReportPage';
import { AdvanceLedgerPage } from '@/features/payroll/pages/AdvanceLedgerPage';
import { SalaryReportPage } from '@/features/payroll/pages/SalaryReportPage';
import { PayrollSettingsPage } from '@/features/payroll/pages/PayrollSettingsPage';

// TFO Job Work Management
import { TfoLayout } from '@/features/tfo/layouts/TfoLayout';
import { TfoDashboardPage } from '@/features/tfo/pages/TfoDashboardPage';
import { TfoPartyMasterPage } from '@/features/tfo/pages/TfoPartyMasterPage';
import { TfoDeliveryPage } from '@/features/tfo/pages/TfoDeliveryPage';
import { TfoReceiptPage } from '@/features/tfo/pages/TfoReceiptPage';
import { TfoEmptyRollPage } from '@/features/tfo/pages/TfoEmptyRollPage';
import { TfoStockBalancePage } from '@/features/tfo/pages/TfoStockBalancePage';
import { TfoReportsPage } from '@/features/tfo/pages/TfoReportsPage';

// Sizing Beam Management
import { SizingLayout } from '@/features/sizing/layouts/SizingLayout';
import { SizingDashboardPage } from '@/features/sizing/pages/SizingDashboardPage';
import { SizingPartyMasterPage } from '@/features/sizing/pages/SizingPartyMasterPage';
import { SizingOrdersPage } from '@/features/sizing/pages/SizingOrdersPage';
import { SizingOrderDetailPage } from '@/features/sizing/pages/SizingOrderDetailPage';
import { EmptyPipePickupPage } from '@/features/sizing/pages/EmptyPipePickupPage';
import { SizedBeamDeliveryPage } from '@/features/sizing/pages/SizedBeamDeliveryPage';
import { PipeMovementLedgerPage } from '@/features/sizing/pages/PipeMovementLedgerPage';
import { SizingReportsPage } from '@/features/sizing/pages/SizingReportsPage';

// Sales & Purchase Management
import { SalesPurchaseLayout } from '@/features/sales-purchase/layouts/SalesPurchaseLayout';
import { PurchaseBillsPage } from '@/features/sales-purchase/pages/PurchaseBillsPage';
import { SalesBillsPage } from '@/features/sales-purchase/pages/SalesBillsPage';
import { PaymentsPage } from '@/features/sales-purchase/pages/PaymentsPage';
import { CreditDebitNotesPage } from '@/features/sales-purchase/pages/CreditDebitNotesPage';
import { SalesPurchaseReportsPage } from '@/features/sales-purchase/pages/SalesPurchaseReportsPage';
import { TradePartyMasterPage } from '@/features/sales-purchase/pages/TradePartyMasterPage';

// Grey Delivery (Soda)
import { GreySodaPage } from '@/features/grey-delivery/pages/GreySodaPage';

// Super Admin
import { SuperAdminLayout } from '@/features/super-admin/pages/SuperAdminLayout';
import { SuperAdminOverviewPage } from '@/features/super-admin/pages/SuperAdminOverviewPage';
import { FactoryManagementPage } from '@/features/super-admin/pages/FactoryManagementPage';
import { FactoryAdminManagementPage } from '@/features/super-admin/pages/FactoryAdminManagementPage';
import { SuperAdminUsersPage } from '@/features/super-admin/pages/SuperAdminUsersPage';
import { RolesPermissionsPage } from '@/features/super-admin/pages/RolesPermissionsPage';
import { CrossFactoryAnalyticsPage } from '@/features/super-admin/pages/CrossFactoryAnalyticsPage';
import { SuperAdminBackupPage } from '@/features/super-admin/pages/SuperAdminBackupPage';
import { AuditLogsPage } from '@/features/super-admin/pages/AuditLogsPage';
import { PlatformSettingsPage } from '@/features/super-admin/pages/PlatformSettingsPage';

import { AppLayout } from '@/components/layout/AppLayout';

const MODULE_FALLBACK_ROUTES: ReadonlyArray<{ key: ModuleKey; path: string }> = [
  { key: 'production', path: '/production-sheets' },
  { key: 'yarn', path: '/yarn' },
  { key: 'fabric', path: '/fabrics' },
  { key: 'beams', path: '/beams' },
  { key: 'analytics', path: '/analytics/production' },
  { key: 'payroll', path: '/payroll' },
  { key: 'tfo', path: '/tfo' },
  { key: 'sizing', path: '/sizing' },
  { key: 'sales_purchase', path: '/sales-purchase' },
  { key: 'grey_delivery', path: '/grey-delivery' },
  { key: 'fabric_defect', path: '/fabric-defect' },
];

function HomeOrRedirect() {
  const { user } = useAuth();
  if (user?.role === UserRole.FABRIC_INSPECTOR) {
    return <Navigate to="/fabric-defect/new" replace />;
  }
  if (!user || user.role === UserRole.SUPER_ADMIN) {
    return <AuthenticatedHomePage />;
  }
  const isMachinesEnabled = user.modules ? user.modules.machines === true : true;
  if (isMachinesEnabled) {
    return <AuthenticatedHomePage />;
  }
  const fallback = MODULE_FALLBACK_ROUTES.find((m) => user.modules?.[m.key] === true);
  return <Navigate to={fallback ? fallback.path : '/settings'} replace />;
}

function FabricDefectNonInspectorGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === UserRole.FABRIC_INSPECTOR) {
    return <Navigate to="/fabric-defect/new" replace />;
  }
  return <>{children}</>;
}

export const router = createBrowserRouter([
  // ── Public ────────────────────────────────────────────────────────────────
  { path: '/', element: <WelcomePage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/unauthorized', element: <UnauthorizedPage /> },

  // ── Protected Application Shell with Left Menubar ─────────────────────────
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: '/home',
        element: <HomeOrRedirect />,
      },
      {
        path: '/yarn',
        element: (
          <ProtectedRoute requiredModule="yarn">
            <YarnMasterPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/fabrics',
        element: (
          <ProtectedRoute requiredModule="fabric">
            <FabricMasterPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/fabric-costing',
        element: (
          <ProtectedRoute requiredModule="fabric">
            <FabricCostingPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/beams',
        element: (
          <ProtectedRoute requiredModule="beams">
            <BeamMasterPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/machines',
        element: (
          <ProtectedRoute requiredModule="machines">
            <MachineListPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/machines/:id',
        element: (
          <ProtectedRoute requiredModule="machines">
            <MachineDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/production-sheets',
        element: (
          <ProtectedRoute requiredModule="production">
            <ProductionSheetPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/analytics',
        element: <Navigate to="/analytics/production" replace />,
      },
      {
        path: '/analytics/production',
        element: (
          <ProtectedRoute requiredModule="analytics">
            <ProductionAnalysisPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/analytics/machines',
        element: (
          <ProtectedRoute requiredModule="analytics">
            <MachineAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/analytics/fabric-quality',
        element: (
          <ProtectedRoute requiredModule="analytics">
            <FabricQualityAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/analytics/performance',
        element: (
          <ProtectedRoute requiredModule="analytics">
            <MachinePerformancePage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/analytics/efficiency',
        element: (
          <ProtectedRoute requiredModule="analytics">
            <EfficiencyAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/settings',
        element: (
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        ),
      },

      // ── Payroll & Attendance Management ───────────────────────────────────
      {
        path: '/payroll',
        element: (
          <ProtectedRoute
            allowedRoles={[UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER]}
            requiredModule="payroll"
          >
            <PayrollLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="/payroll/employees" replace /> },
          { path: 'employees', element: <EmployeeListPage /> },
          { path: 'daily', element: <DailyAttendanceSheetPage /> },
          { path: 'history', element: <AttendanceHistoryPage /> },
          { path: 'individual-report', element: <IndividualAttendanceReportPage /> },
          { path: 'advances', element: <AdvanceLedgerPage /> },
          { path: 'salary', element: <SalaryReportPage /> },
          { path: 'settings', element: <PayrollSettingsPage /> },
        ],
      },

      // ── TFO Job Work Management ────────────────────────────────────────────
      {
        path: '/tfo',
        element: (
          <ProtectedRoute requiredModule="tfo">
            <TfoLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="/tfo/dashboard" replace /> },
          { path: 'dashboard', element: <TfoDashboardPage /> },
          { path: 'parties', element: <TfoPartyMasterPage /> },
          { path: 'deliveries', element: <TfoDeliveryPage /> },
          { path: 'receipts', element: <TfoReceiptPage /> },
          { path: 'empty-rolls', element: <TfoEmptyRollPage /> },
          { path: 'balances', element: <TfoStockBalancePage /> },
          { path: 'reports', element: <TfoReportsPage /> },
        ],
      },

      // ── Sizing Beam Management ─────────────────────────────────────────────
      {
        path: '/sizing',
        element: (
          <ProtectedRoute requiredModule="sizing">
            <SizingLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="/sizing/dashboard" replace /> },
          { path: 'dashboard', element: <SizingDashboardPage /> },
          { path: 'parties', element: <SizingPartyMasterPage /> },
          { path: 'orders', element: <SizingOrdersPage /> },
          { path: 'orders/:id', element: <SizingOrderDetailPage /> },
          { path: 'pickups', element: <EmptyPipePickupPage /> },
          { path: 'deliveries', element: <SizedBeamDeliveryPage /> },
          { path: 'pipe-ledger', element: <PipeMovementLedgerPage /> },
          { path: 'reports', element: <SizingReportsPage /> },
        ],
      },

      // ── Sales & Purchase Management ─────────────────────────────────────────
      {
        path: '/sales-purchase',
        element: (
          <ProtectedRoute requiredModule="sales_purchase">
            <SalesPurchaseLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="/sales-purchase/purchase-bills" replace /> },
          { path: 'overview', element: <Navigate to="/sales-purchase/purchase-bills" replace /> },
          { path: 'purchase-bills', element: <PurchaseBillsPage /> },
          { path: 'sales-bills', element: <SalesBillsPage /> },
          { path: 'notes', element: <CreditDebitNotesPage /> },
          { path: 'payments', element: <PaymentsPage /> },
          { path: 'reports', element: <SalesPurchaseReportsPage /> },
          { path: 'parties', element: <TradePartyMasterPage /> },
        ],
      },

      // ── Grey Delivery (Soda) ───────────────────────────────────────────────
      {
        path: '/grey-delivery',
        element: (
          <ProtectedRoute requiredModule="grey_delivery">
            <GreySodaPage />
          </ProtectedRoute>
        ),
      },

      // ── Fabric Defect (Mending / Folding) ──────────────────────────────────
      {
        path: '/fabric-defect',
        element: (
          <ProtectedRoute requiredModule="fabric_defect">
            <FabricDefectNonInspectorGuard>
              <FabricDefectListPage />
            </FabricDefectNonInspectorGuard>
          </ProtectedRoute>
        ),
      },
      {
        path: '/fabric-defect/new',
        element: (
          <ProtectedRoute requiredModule="fabric_defect">
            <FabricDefectFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/fabric-defect/:id',
        element: (
          <ProtectedRoute requiredModule="fabric_defect">
            <FabricDefectNonInspectorGuard>
              <FabricDefectDetailPage />
            </FabricDefectNonInspectorGuard>
          </ProtectedRoute>
        ),
      },
      {
        path: '/fabric-defect/:id/edit',
        element: (
          <ProtectedRoute requiredModule="fabric_defect">
            <FabricDefectNonInspectorGuard>
              <FabricDefectFormPage />
            </FabricDefectNonInspectorGuard>
          </ProtectedRoute>
        ),
      },

      // ── Super Admin Portal (Platform-Wide) ────────────────────────────────
      {
        path: '/super-admin',
        element: (
          <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
            <SuperAdminLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <SuperAdminOverviewPage /> },
          { path: 'factories', element: <FactoryManagementPage /> },
          { path: 'admins', element: <FactoryAdminManagementPage /> },
          { path: 'users', element: <SuperAdminUsersPage /> },
          { path: 'roles', element: <RolesPermissionsPage /> },
          { path: 'analytics', element: <CrossFactoryAnalyticsPage /> },
          { path: 'backup', element: <SuperAdminBackupPage /> },
          { path: 'audit-logs', element: <AuditLogsPage /> },
          { path: 'settings', element: <PlatformSettingsPage /> },
        ],
      },
    ],
  },

  // ── Fallback ──────────────────────────────────────────────────────────────
  { path: '/404', element: <NotFoundPage /> },
  { path: '*', element: <Navigate to="/404" replace /> },
]);
