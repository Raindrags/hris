'use client';

import { useEffect } from 'react';

export function FleetThemeSync() {
  useEffect(() => {
    const html = document.documentElement;
    const hadDark = html.classList.contains('dark');

    html.classList.remove('dark');
    html.classList.add('light', 'fleet-light');

    return () => {
      html.classList.remove('light', 'fleet-light');
      if (hadDark) {
        html.classList.add('dark');
      }
    };
  }, []);

  return null;
}