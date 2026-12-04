import { motion } from 'framer-motion';
import { Link, NavLink, useLocation, useOutlet } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Select } from '../ui/Field';
import { ThemeToggle } from './ThemeToggle';
import type { ThemeChoice } from '../../hooks/useTheme';
import { useSession } from '../../state/useSession';
import type { Role } from '../../api/types';

interface NavItem {
  to: string;
  label: string;
  roles: Role[];
}

const ALL: Role[] = ['superadmin', 'admin', 'controller', 'user'];
const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', roles: ALL },
  { to: '/ingest', label: 'Ingest', roles: ALL },
  { to: '/documents', label: 'Cockpit', roles: ALL },
  { to: '/incoming', label: 'Incoming', roles: ['superadmin', 'admin', 'controller'] },
  { to: '/audit', label: 'Audit trail', roles: ALL },
  { to: '/admin/companies', label: 'Companies', roles: ['superadmin'] },
  { to: '/admin/users', label: 'Users', roles: ['superadmin', 'admin'] },
  { to: '/admin/erp', label: 'ERP systems', roles: ['superadmin', 'admin'] },
  { to: '/admin/drc', label: 'SAP DRC', roles: ['superadmin', 'admin'] },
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

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-800 dark:bg-slate-900">
        <span className="text-base font-semibold">{appName}</span>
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
        <nav aria-label="Main" className="w-52 shrink-0 border-r border-slate-200 p-4 dark:border-slate-800">
          <ul className="space-y-1">
            {menu.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-2 text-sm ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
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
