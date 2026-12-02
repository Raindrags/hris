'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { DRIVER_MOBILE_TABS } from '../../config/navigation';

export function DriverMobileNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-white md:hidden print:hidden">
      <div className="grid grid-cols-2">
        {DRIVER_MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isHistory = item.href.includes('tab=history');
          const isActive =
            pathname === '/fleet/driver' &&
            (isHistory ? currentTab === 'history' : currentTab !== 'history');

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium',
                isActive ? 'text-blue-600' : 'text-slate-500'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}