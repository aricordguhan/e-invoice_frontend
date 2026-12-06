import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { RequireRole, RequireUser } from './components/layout/Guards';
import { useTheme } from './hooks/useTheme';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { IngestPage } from './pages/IngestPage';
import { BatchPage } from './pages/BatchPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { DocumentDetailPage } from './pages/DocumentDetailPage';
import { DocumentEditPage } from './pages/DocumentEditPage';
import { IncomingPage } from './pages/IncomingPage';
import { AuditPage } from './pages/AuditPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { UsersPage } from './pages/UsersPage';
import { ErpPage } from './pages/ErpPage';
import { DrcPage } from './pages/DrcPage';
import { CountryRulesPage } from './pages/CountryRulesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';

export function App() {
  const { choice, setChoice } = useTheme();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage theme={choice} onThemeChange={setChoice} />} />
      <Route
        element={
          <RequireUser>
            <AppShell theme={choice} onThemeChange={setChoice} />
          </RequireUser>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="account/password" element={<ChangePasswordPage />} />
        <Route path="ingest" element={<IngestPage />} />
        <Route path="batches/:id" element={<BatchPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="documents/:id" element={<DocumentDetailPage />} />
        <Route path="documents/:id/edit" element={<DocumentEditPage />} />
        <Route
          path="incoming"
          element={
            <RequireRole roles={['superadmin', 'admin', 'controller']}>
              <IncomingPage />
            </RequireRole>
          }
        />
        <Route path="audit" element={<AuditPage />} />
        <Route path="country-rules" element={<CountryRulesPage />} />
        <Route
          path="admin/companies"
          element={
            <RequireRole roles={['superadmin']}>
              <CompaniesPage />
            </RequireRole>
          }
        />
        <Route
          path="admin/users"
          element={
            <RequireRole roles={['superadmin', 'admin']}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route
          path="admin/erp"
          element={
            <RequireRole roles={['superadmin', 'admin']}>
              <ErpPage />
            </RequireRole>
          }
        />
        <Route
          path="admin/drc"
          element={
            <RequireRole roles={['superadmin', 'admin']}>
              <DrcPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
