import React from 'react';
import { useApp } from '../../context/AppContext';
import { Home, GraduationCap, Plus, Wallet, Award } from 'lucide-react';

export const BottomNav = () => {
  const { activeTab, setActiveTab, setIsQuickAddOpen } = useApp();

  return (
    <div className="bottom-nav-container">
      <nav className="bottom-nav-bar">
        {/* 1. Beranda */}
        <button
          type="button"
          className={`nav-item-btn ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          <Home size={20} strokeWidth={activeTab === 'home' ? 2.4 : 1.9} />
          <span>Beranda</span>
        </button>

        {/* 2. Akademik */}
        <button
          type="button"
          className={`nav-item-btn ${activeTab === 'academic' ? 'active' : ''}`}
          onClick={() => setActiveTab('academic')}
        >
          <GraduationCap size={20} strokeWidth={activeTab === 'academic' ? 2.4 : 1.9} />
          <span>Akademik</span>
        </button>

        {/* 3. Floating Quick Add (+) Button */}
        <button
          type="button"
          className="floating-add-btn"
          onClick={() => setIsQuickAddOpen(true)}
          title="Tambah Transaksi, Tugas, atau Catatan"
          aria-label="Catat Cepat"
        >
          <Plus size={24} strokeWidth={2.7} />
        </button>

        {/* 4. Keuangan / Budget */}
        <button
          type="button"
          className={`nav-item-btn ${activeTab === 'finance' ? 'active' : ''}`}
          onClick={() => setActiveTab('finance')}
        >
          <Wallet size={20} strokeWidth={activeTab === 'finance' ? 2.4 : 1.9} />
          <span>Keuangan</span>
        </button>

        {/* 5. Nilai & IPK */}
        <button
          type="button"
          className={`nav-item-btn ${activeTab === 'grades' ? 'active' : ''}`}
          onClick={() => setActiveTab('grades')}
        >
          <Award size={20} strokeWidth={activeTab === 'grades' ? 2.4 : 1.9} />
          <span>Nilai & IPK</span>
        </button>
      </nav>
    </div>
  );
};
