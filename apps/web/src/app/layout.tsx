import type { Metadata } from 'next';
import React from 'react';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { AppProviders } from '@/components/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'ChurchKE ERP',
  description: 'Enterprise Church Management ERP'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AntdRegistry>
          <AppProviders>{children}</AppProviders>
        </AntdRegistry>
      </body>
    </html>
  );
}
