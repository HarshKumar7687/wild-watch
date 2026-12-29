import { useState } from 'react';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import SendAidFAB from './SendAidFAB.jsx';
import FullscreenFeedModal from '../camera/FullscreenFeedModal.jsx';
import SendAidModal from '../aid/SendAidModal.jsx';
import ToastContainer from '../common/ToastContainer.jsx';

export default function AppShell({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-ink">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onOpenSidebar={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6">{children}</main>
      </div>

      {/* Persistent Global Overlays */}
      <SendAidFAB />
      <FullscreenFeedModal />
      <SendAidModal />
      <ToastContainer />
    </div>
  );
}
