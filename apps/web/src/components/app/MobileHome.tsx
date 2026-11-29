'use client';

import { useEffect } from 'react';

/** Start page of the Android app: hands over to the planner at /app/. */
export function MobileHome() {
  useEffect(() => {
    window.location.replace('/app/');
  }, []);
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        fontSize: '2.5rem',
      }}
    >
      <span className="deva">भीड़</span>
    </main>
  );
}
