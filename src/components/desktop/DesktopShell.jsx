import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { DesktopSidebar } from './DesktopSidebar';
import { DesktopTopbar } from './DesktopTopbar';

export const DesktopShell = ({ children }) => {
  const {
    activeTab,
    financeSubtab,
    academicTab,
    extrasSubtab,
    setIsQuickAddOpen,
    setQuickAddType,
    isQuickAddOpen,
    setIsCycleModalOpen
  } = useApp();
  const scrollRegionRef = useRef(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('mkl_desktop_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mkl_desktop_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Global keyboard shortcuts for desktop productivity
  useEffect(() => {
    const onKeyDown = (e) => {
      // Ctrl+K / Cmd+K -> Toggle QuickAddModal
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isQuickAddOpen) {
          setIsQuickAddOpen(false);
        } else {
          setQuickAddType('transaction');
          setIsQuickAddOpen(true);
        }
      } else if (e.key === 'Escape') {
        if (isQuickAddOpen) setIsQuickAddOpen(false);
        setIsCycleModalOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isQuickAddOpen, setIsQuickAddOpen, setQuickAddType, setIsCycleModalOpen]);

  // Reset scroll position of workspace canvas cleanly when navigating between views
  useEffect(() => {
    if (scrollRegionRef.current) {
      scrollRegionRef.current.scrollTop = 0;
    }
  }, [activeTab, financeSubtab, academicTab, extrasSubtab]);

  return (
    <div className={`desktop-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />
      <div className="desktop-main-area">
        <DesktopTopbar />
        <div ref={scrollRegionRef} className="desktop-scroll-region">
          <main className="desktop-workspace">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};
