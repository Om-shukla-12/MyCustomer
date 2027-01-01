import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

import Colors from '@/constants/Colors';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering.
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>MyCustomers — Offline Customer, Sales, Stock &amp; LIC App</title>
        <meta
          name="description"
          content="Free offline-first CRM for small businesses. Track customers by area, daily visits, product sales, EMIs, stock, LIC policies, phone follow-up reminders, and Google Drive auto-backup."
        />
        <meta property="og:title" content="MyCustomers — Offline Customer, Sales & LIC App" />
        <meta
          property="og:description"
          content="Download the Android APK or open the free web app. Private local SQLite, English & Gujarati, phone notification bar alerts, and Google Drive auto-backup."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://mycustomers.expo.app/" />
        <meta property="og:image" content="https://mycustomers.expo.app/icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="MyCustomers" />
        <link rel="apple-touch-icon" href="/icon.png" />
        <link rel="icon" href="/icon.png" />

        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const responsiveBackground = `
:root, body {
  color-scheme: light;
  background-color: ${Colors.light.bg};
}
@media (prefers-color-scheme: dark) {
  :root, body {
    color-scheme: dark;
    background-color: ${Colors.dark.bg};
  }
}`;
