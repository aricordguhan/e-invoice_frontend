import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { NavLink } from 'react-router-dom';

export interface SidebarItem {
  to: string;
  label: string;
  icon: IconName;
  // Items with a group show under a heading (a thin line when the menu is collapsed).
  group?: string;
}

export type IconName =
  'dashboard' | 'ingest' | 'cockpit' | 'incoming' | 'audit' | 'companies' | 'users' | 'erp' | 'drc' | 'rules';

const STORAGE_KEY = 'ecm-sidebar';
export const EXPANDED_PX = 240;
export const COLLAPSED_PX = 72;

// The choice is read once, when the sidebar first renders, so a reload shows the same width at once.
function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function writeCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded');
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
}

// Simple outline icons (24 px grid), one per menu item.
const PATHS: Record<IconName, string> = {
  dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  ingest: 'M12 3v12M7 8l5-5 5 5M4 17v3h16v-3',
  cockpit: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  incoming: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5',
  audit: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  companies: 'M4 21V7l8-4 8 4v14M9 21v-6h6v6M8 10h.01M12 10h.01M16 10h.01',
  users:
    'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  erp: 'M9 3v5M15 3v5M7 8h10v4a5 5 0 0 1-10 0zM12 17v4',
  drc: 'M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5a4 4 0 0 1 .5 8.5H7z',
  rules: 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9 12l2 2 4-4',
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={PATHS[name]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
    isActive
      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
  }`;

// One menu entry. When collapsed, its label is hidden and a tooltip shows on hover and on keyboard focus.
function Entry({
  item,
  collapsed,
  tooltipId,
  onNavigate,
}: {
  item: SidebarItem;
  collapsed: boolean;
  tooltipId: string;
  onNavigate?: () => void;
}) {
  return (
    <li className="group relative">
      <NavLink
        to={item.to}
        end={item.to === '/'}
        aria-label={item.label}
        aria-describedby={collapsed ? tooltipId : undefined}
        onClick={onNavigate}
        className={linkClass}
      >
        <Icon name={item.icon} />
        <span className={collapsed ? 'sr-only' : 'truncate'}>{item.label}</span>
      </NavLink>
      {collapsed ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="pointer-events-none absolute left-full top-1/2 z-30 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow group-focus-within:block group-hover:block dark:bg-slate-100 dark:text-slate-900"
        >
          {item.label}
        </span>
      ) : null}
    </li>
  );
}

// A heading before the first item of a group; a thin line when the menu is collapsed.
function GroupHeading({ label, collapsed }: { label: string; collapsed: boolean }) {
  return collapsed ? (
    <li aria-hidden="true" className="my-2 border-t border-slate-200 dark:border-slate-800" />
  ) : (
    <li className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</li>
  );
}

// Desktop: a column that collapses to icons. Small screens: a drawer opened from the top bar (see MobileMenu).
export function Sidebar({ items }: { items: SidebarItem[] }) {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : 0.2;

  function toggle() {
    setCollapsed((value) => {
      writeCollapsed(!value);
      return !value;
    });
  }

  return (
    <motion.aside
      id="app-sidebar"
      aria-label="Sidebar"
      initial={false}
      animate={{ width: collapsed ? COLLAPSED_PX : EXPANDED_PX }}
      transition={{ duration }}
      className="hidden shrink-0 flex-col border-r border-slate-200 p-3 md:flex dark:border-slate-800"
    >
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-1">
          {items.map((item, index) => (
            <Fragment key={item.to}>
              {item.group && item.group !== items[index - 1]?.group ? (
                <GroupHeading label={item.group} collapsed={collapsed} />
              ) : null}
              <Entry item={item} collapsed={collapsed} tooltipId={`tip-${item.icon}`} />
            </Fragment>
          ))}
        </ul>
      </nav>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        aria-controls="app-sidebar"
        aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
        className="mt-3 flex items-center justify-center gap-3 rounded-md px-3 py-2 text-lg hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <span aria-hidden="true">☰</span>
        <motion.span
          animate={{ opacity: collapsed ? 0 : 1 }}
          transition={{ duration }}
          className={collapsed ? 'sr-only' : 'text-sm'}
        >
          {collapsed ? 'Menu' : 'Collapse'}
        </motion.span>
      </button>
    </motion.aside>
  );
}

// Small screens: the same menu as a drawer that slides in from the left. Escape or a click outside closes it.
export function MobileMenu({
  items,
  open,
  onClose,
  trigger,
}: {
  items: SidebarItem[];
  open: boolean;
  onClose: () => void;
  trigger: ReactNode;
}) {
  const reduced = useReducedMotion();
  const navRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    navRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {trigger}
      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            id="mobile-menu"
            initial={{ x: reduced ? 0 : -260 }}
            animate={{ x: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="absolute inset-y-0 left-0 flex w-60 flex-col bg-white p-4 shadow-xl dark:bg-slate-900"
          >
            <nav aria-label="Main" ref={navRef}>
              <ul className="space-y-1">
                {items.map((item, index) => (
                  <Fragment key={item.to}>
                    {item.group && item.group !== items[index - 1]?.group ? (
                      <GroupHeading label={item.group} collapsed={false} />
                    ) : null}
                    <Entry
                      item={item}
                      collapsed={false}
                      tooltipId={`mobile-tip-${item.icon}`}
                      onNavigate={onClose}
                    />
                  </Fragment>
                ))}
              </ul>
            </nav>
          </motion.div>
        </div>
      ) : null}
    </>
  );
}
