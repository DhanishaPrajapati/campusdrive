import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { UploadModal } from '../files/UploadModal';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickUploadOpen, setQuickUploadOpen] = useState(false);
  const [uploadRefreshSignal, setUploadRefreshSignal] = useState(0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopBar
          onOpenMenu={() => setSidebarOpen(true)}
          onQuickUpload={() => setQuickUploadOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet context={{ uploadRefreshSignal, openQuickUpload: () => setQuickUploadOpen(true) }} />
        </main>
      </div>

      <UploadModal
        open={quickUploadOpen}
        onClose={() => setQuickUploadOpen(false)}
        onUploaded={() => setUploadRefreshSignal((n) => n + 1)}
      />
    </div>
  );
}
