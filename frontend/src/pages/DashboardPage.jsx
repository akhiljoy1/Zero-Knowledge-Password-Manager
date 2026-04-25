import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, RefreshCw, Cloud } from 'lucide-react';
import axios from 'axios';
import Sidebar from '../components/Sidebar';
import VaultItemCard from '../components/VaultItemCard';
import VaultItemModal from '../components/VaultItemModal';
import Toast, { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/constants';
import { encryptVault } from '../crypto';
import { getPasswordStrength } from '../utils/passwordGenerator';
import { isBreached } from '../utils/breachCheck';
import { getAlertCount } from '../utils/security';

import { useLocation, useSearchParams } from 'react-router-dom';
import { getStorageItem as getStore, setStorageItem as setStore } from '../utils/storage';

const API = API_URL;

/* ── Stat Cards ──────────────────────────────────────────────────────────── */
const statCards = (items) => {
  return [
    {
      label: 'Total Credentials',
      value: items.length,
      icon: '🔑',
      bg: 'rgba(79,70,229,0.08)',
      trend: null
    },
    {
      label: 'Strong Passwords',
      value: items.filter(i =>
        i.strengthScore >= 3 && !i.breached
      ).length,
      icon: '🛡️',
      bg: 'rgba(16,185,129,0.08)',
      trend: 'up'
    },
    {
      label: 'Need Attention',
      value: items.filter(i =>
        i.strengthScore < 2 || i.breached
      ).length,
      icon: '⚠️',
      bg: 'rgba(245,158,11,0.08)',
      trend: items.filter(i =>
        i.strengthScore < 2 || i.breached
      ).length > 0 ? 'down' : null
    },
    {
      label: 'Vault Health',
      value:
        items.length === 0
          ? '—'
          : `${Math.round(
            (items.reduce((s, i) => {
              let score = i.strengthScore;
              if (i.breached) score = 0;
              return s + score;
            }, 0) /
              (items.length * 4)) *
            100
          )}%`,
      icon: '❤️',
      bg: 'rgba(6,182,212,0.08)',
      trend: 'up'
    }
  ];
};

/* ── Delete Confirmation Modal ───────────────────────────────────────────── */
const DeleteModal = ({ show, siteName, onConfirm, onCancel }) => (
  <AnimatePresence>
    {show && (
      <motion.div
        className="delete-modal-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
      >
        <motion.div
          className="delete-modal-card"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          onClick={e => e.stopPropagation()}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🗑️</div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.4rem' }}>Delete Credential</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Remove <strong>{siteName}</strong> from your vault? This cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button className="btn-outline-brand" style={{ padding: '0.55rem 1.5rem', fontSize: '0.9rem' }} onClick={onCancel}>Cancel</button>
            <button
              style={{ background: 'var(--brand-danger)', border: 'none', color: '#fff', padding: '0.55rem 1.5rem', borderRadius: 'var(--radius-pill)', fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer' }}
              onClick={onConfirm}
            >
              Delete
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

/* ── Main Dashboard ──────────────────────────────────────────────────────── */
const DashboardPage = () => {
  const { token, dek, vault, email, updateVault, fetchVault, logout, hasLocalVault } = useAuth();
  const { toasts, toast, dismissToast } = useToast();
  const location = useLocation();

  const [activeSection, setActiveSection] = useState('vault');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, site }

  const [searchParams, setSearchParams] = useSearchParams();
  const hasHandledRef = React.useRef(null);

  // 🛡️ Sync: Fetch latest vault from cloud on mount
  React.useEffect(() => {
    if (token && dek && token !== 'local-session') {
      fetchVault();
    }
  }, [token, dek]);

  /* ── Bridge for Fix Now (Actionable Alerts) ────────────────────────────── */
  React.useEffect(() => {
    // 1. Check location state (internal navigation)
    if (location.state?.fixItem) {
      setEditItem(location.state.fixItem);
      setShowModal(true);
      // Clean up to prevent re-open
      window.history.replaceState({}, document.title);
      return;
    }

    // 2. Check query params (URL-based navigation/fallback)
    const editId = searchParams.get('editId');
    if (editId && vault.length > 0 && hasHandledRef.current !== editId) {
      const itemToFix = vault.find(i => i.id === editId);
      if (itemToFix) {
        hasHandledRef.current = editId; // Mark as handled for this navigation
        setEditItem(itemToFix);
        setShowModal(true);
        // Clean URL using useSearchParams for reliable cleanup
        searchParams.delete('editId');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, vault, location.state]);

  /* ── Sanitized Vault & Callbacks ─────────────────────────────────────────── */
  const sanitizedVault = useMemo(() => {
    return vault.map(item => {
      const { password, ...sanitized } = item;
      const strength = getPasswordStrength(password || '');
      return { 
        ...sanitized, 
        strengthScore: strength.score, 
        strengthLabel: strength.label,
        strengthColor: strength.label.toLowerCase()
      };
    });
  }, [vault]);

  const handleCopyPassword = (id) => {
    const item = vault.find(i => i.id === id);
    return item?.password || '';
  };

  const handleRevealPassword = (id) => {
    const item = vault.find(i => i.id === id);
    return item?.password || '';
  };

  const handleAutofill = (item) => {
    if (typeof chrome !== 'undefined' && chrome?.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[tabs.length - 1]?.id) {
          chrome.tabs.sendMessage(tabs[tabs.length - 1].id, {
            action: 'FILL_CREDENTIALS',
            payload: {
              username: item.username,
              password: item.password
            }
          });
        }
      });
    }
  };

  /* ── Search filter ─────────────────────────────────────────────────────── */
  const filtered = useMemo(() =>
    sanitizedVault.filter(i =>
      (i.title || i.site || '').toLowerCase().includes(search.toLowerCase()) ||
      (i.username || '').toLowerCase().includes(search.toLowerCase())
    ), [sanitizedVault, search]);
  const alertCount = useMemo(() => getAlertCount(vault), [vault]);
  /* ── Add / Edit ─────────────────────────────────────────────────────────── */
  const handleSave = async (item) => {
    const newVault = editItem
      ? vault.map(i => i.id === item.id ? item : i)
      : [...vault, { ...item, id: crypto.randomUUID(), createdAt: new Date().toISOString() }];

    setSyncing(true);
    try {
      await updateVault(newVault);
      setShowModal(false);
      setEditItem(null);
      toast.success(editItem ? '✏️ Credential updated!' : '🔐 Credential added!');
    } catch (e) {
      toast.error('Failed to save changes.');
    } finally {
      setSyncing(false);
    }
  };

  /* ── Delete ─────────────────────────────────────────────────────────────── */
  const handleDelete = (id, site) => setDeleteTarget({ id, site });

  const confirmDelete = async () => {
    const newVault = vault.filter(i => i.id !== deleteTarget.id);

    setSyncing(true);
    try {
      await updateVault(newVault);
      setDeleteTarget(null);
      toast.success('🗑️ Credential deleted.');
    } catch (e) {
      toast.error('Failed to delete.');
    } finally {
      setSyncing(false);
    }
  };

  /* ── Open modals ────────────────────────────────────────────────────────── */
  const openAdd = () => { setEditItem(null); setShowModal(true); };
  const openEdit = (item) => { setEditItem(item); setShowModal(true); };
  
  /* ── Actionable Alerts: Fix Now ────────────────────────────────────────── */
  const handleFix = (item) => {
    setEditItem(item);
    setShowModal(true);
  };

  /* ── Handle logout ──────────────────────────────────────────────────────── */
  const handleLogout = () => {
    toast.info('🔒 Vault locked. Goodbye!');
    setTimeout(() => logout(), 800);
  };

  /* ── UI ─────────────────────────────────────────────────────────────────── */
  return (
    <div className="dashboard-layout">
      <Sidebar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        email={email}
        vaultCount={vault.length}
        alertCount={alertCount}
        onLogout={handleLogout}
      />

      <main className="dashboard-main">
        {/* Topbar */}
        <div className="dashboard-topbar">
          <div className="topbar-search">
            <span className="topbar-search-icon"><Search size={16} /></span>
            <input
              type="text"
              placeholder="Search credentials…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="ms-auto d-flex gap-2 align-items-center">
            {/* Sync indicator */}
            {syncing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-muted)', padding: '0.4rem 0.85rem', background: 'rgba(79,70,229,0.06)', borderRadius: 'var(--radius-pill)', border: '1.5px solid var(--border-color)' }}
              >
                <RefreshCw size={14} className="spin-icon" />
                Syncing…
              </motion.div>
            )}
            {!syncing && (
              <div 
                onClick={() => {
                  toast.info('☁️ Syncing with cloud...');
                  fetchVault();
                }}
                title="Click to manually refresh"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--brand-success)', padding: '0.4rem 0.85rem', background: 'rgba(16,185,129,0.06)', borderRadius: 'var(--radius-pill)', border: '1.5px solid rgba(16,185,129,0.2)' }}
              >
                <Cloud size={14} />
                Encrypted
              </div>
            )}
            <button onClick={openAdd} className="btn-brand" style={{ padding: '0.55rem 1.25rem', fontSize: '0.88rem', gap: 6 }}>
              <Plus size={18} /> Add Credential
            </button>
          </div>
        </div>

        <div className="dashboard-content">
          {/* Stat Cards */}
          <div className="row g-3 stat-cards">
            {statCards(sanitizedVault).map((card, i) => (
              <div className="col-6 col-lg-3" key={i}>
                <motion.div
                  className="stat-card"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <div className="stat-card-icon" style={{ background: card.bg }}>
                    {card.icon}
                  </div>
                  {card.trend && (
                    <div className={`stat-card-trend ${card.trend === 'up' ? 'trend-up' : 'trend-down'}`}>
                      {card.trend === 'up' ? '↑ Good' : '↓ Low'}
                    </div>
                  )}
                  <div className="stat-card-value">{card.value}</div>
                  <div className="stat-card-label">{card.label}</div>
                </motion.div>
              </div>
            ))}
          </div>

          {/* Vault Header */}
          <div className="d-flex align-items-center justify-content-between mb-3 mt-4">
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>
              {search ? `Results for "${search}"` : 'All Credentials'}
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {filtered.length} of {sanitizedVault.length} items
            </span>
          </div>

          {/* Vault Items */}
          <div className="vault-grid">
            {filtered.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="vault-empty-state"
              >
                <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>
                  {search ? '🔍' : '🔐'}
                </div>
                <p style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.4rem' }}>
                  {search ? 'No credentials found' : 'Your vault is empty'}
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                  {search ? 'Try different keywords.' : 'Add your first credential to get started.'}
                </p>
                {!search && (
                  <button className="btn-brand" style={{ fontSize: '0.88rem', padding: '0.55rem 1.5rem' }} onClick={openAdd}>
                    <Plus size={16} /> Add Credential
                  </button>
                )}
              </motion.div>
            ) : (
              filtered.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <VaultItemCard
                    item={item}
                    onEdit={() => openEdit(vault.find(v => v.id === item.id))}
                    onDelete={handleDelete}
                    onCopyToast={(msg) => toast.success(`📋 ${msg}`)}
                    onCopy={() => handleCopyPassword(item.id)}
                    onReveal={() => handleRevealPassword(item.id)}
                    onAutofill={() => handleAutofill(vault.find(v => v.id === item.id))}
                  />
                </motion.div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* Add/Edit Modal */}
      <VaultItemModal
        show={showModal}
        onHide={() => { setShowModal(false); setEditItem(null); }}
        onSave={handleSave}
        editItem={editItem}
        syncing={syncing}
      />

      {/* Delete Confirmation */}
      <DeleteModal
        show={!!deleteTarget}
        siteName={deleteTarget?.site}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Toast Notifications */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default DashboardPage;
