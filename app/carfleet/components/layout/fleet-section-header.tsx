'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ADMIN_GA_TABS, NavItem, PEMINJAM_TABS } from '../../config/navigation';

export function FleetSectionHeader() {
  const pathname = usePathname();

  let tabs: NavItem[] = [];
  if (pathname.startsWith('/fleet/peminjam')) {
    tabs = PEMINJAM_TABS;
  } else if (pathname.startsWith('/fleet/admin-ga')) {
    tabs = ADMIN_GA_TABS;
  }

  if (tabs.length === 0) return null;

  return (
    <div className="mb-5 overflow-x-auto border-b print:hidden">
      <div className="flex min-w-max items-center gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.title}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}