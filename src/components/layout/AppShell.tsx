import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useLocation, useOutlet } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Select } from '../ui/Field';
import { ThemeToggle } from './ThemeToggle';
import type { ThemeChoice } from '../../hooks/useTheme';
import { useSession } from '../../state/useSession';
import type { Role } from '../../api/types';
import { MobileMenu, Sidebar, type IconName } from './Sidebar';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  roles: Role[];
  group?: string;
}

const ALL: Role[] = ['superadmin', 'admin', 'controller', 'user'];
const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', roles: ALL },
  { to: '/ingest', label: 'Ingest', icon: 'ingest', roles: ALL },
  { to: '/documents', label: 'Cockpit', icon: 'cockpit', roles: ALL },
  { to: '/incoming', label: 'Incoming', icon: 'incoming', roles: ['superadmin', 'admin', 'controller'] },
  { to: '/audit', label: 'Audit trail', icon: 'audit', roles: ALL },
  { to: '/admin/companies', label: 'Companies', icon: 'companies', roles: ['superadmin'] },
  { to: '/admin/users', label: 'Users', icon: 'users', roles: ['superadmin', 'admin'] },
  { to: '/admin/erp', label: 'ERP systems', icon: 'erp', roles: ['superadmin', 'admin'] },
  { to: '/admin/drc', label: 'SAP DRC', icon: 'drc', roles: ['superadmin', 'admin'] },
  // Compliance group: the Country Rules page and the related rule pages.
  { to: '/country-rules', label: 'Country Rules', icon: 'rules', roles: ALL, group: 'Compliance' },
];

interface AppShellProps {
  theme: ThemeChoice;
  onThemeChange: (choice: ThemeChoice) => void;
}

// Top bar (company picker for super admins, theme, sign-out), left menu filtered by role, and the page.
export function AppShell({ theme, onThemeChange }: AppShellProps) {
  const appName = import.meta.env.VITE_APP_NAME;
  const { user, companies, companyId, setCompanyId, logout, hasRole } = useSession();
  const location = useLocation();
  // The current route's element, captured once per render: it is shown as it is, without an exit step.
  const outlet = useOutlet();
  const menu = NAV.filter((item) => hasRole(...item.roles));
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm md:hidden dark:border-slate-700"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen(true)}
          >
            Menu
          </button>
          <span className="text-base font-semibold">{appName}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {hasRole('superadmin') ? (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">Company</span>
              <Select
                aria-label="Company"
                className="w-56 py-1"
                value={companyId ?? ''}
                onChange={(event) => setCompanyId(event.target.value)}
              >
                <option value="">All companies</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}
          <ThemeToggle value={theme} onChange={onThemeChange} />
          <Link to="/account/password" className="text-sm underline">
            {user?.fullName}
          </Link>
          <Button variant="secondary" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </header>
      <div className="flex">
        <Sidebar items={menu} />
        <MobileMenu items={menu} open={mobileOpen} onClose={() => setMobileOpen(false)} trigger={null} />
        {/* The page is rendered as it is when the route changes; only the enter animation runs. No exit wait,
            so a route change can never leave the page hidden. Motion is off with prefers-reduced-motion. */}
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="min-w-0 flex-1 p-6"
        >
          {outlet}
        </motion.main>
      </div>
    </div>
  );
}
