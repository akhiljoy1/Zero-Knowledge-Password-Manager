import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Search, RefreshCw, Shield, Globe, Settings, 
  LogOut, Clipboard, Check, Zap, Info, ChevronRight, X,
  Trash2, User as UserIcon
} from 'lucide-react';
import VaultItemModal from '../components/VaultItemModal';
import Toast, { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { 
  getActiveTabInfo, 
  triggerAutofill, 
  normalizeDomain 
} from '../utils/extensionBridge';

const API = 'http://localhost:5000/api';

const ExtensionDashboard = () => {
  const auth = useAuth();
  const { vault, logout, updateVault, token, fetchVault } = auth;
  const { toasts, toast, dismissToast } = useToast();
  
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab ] = useState({ domain: '', url: '' });
  const [pendingSave, setPendingSave] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const fetchTabAndPending = async () => {
      const info = await getActiveTabInfo();
      setActiveTab(info);

      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ action: 'GET_PENDING_SAVE' }, (pending) => {
          if (pending) setPendingSave(pending);
        });
      }
    };

    fetchTabAndPending();

    if (token && token !== 'local-session') {
      const syncLatest = async () => {
        setSyncing(true);
        try {
          await fetchVault();
        } catch (e) {
          console.error('Proactive sync failed:', e);
        } finally {
          setSyncing(false);
        }
      };
      syncLatest();
    }
  }, [token, fetchVault]);

  const filtered = useMemo(() => {
    let items = vault.map(i => {
      const normalizedItem = normalizeDomain(i.site || i.url || '');
      const normalizedTab = normalizeDomain(activeTab.domain || activeTab.url || '');
      
      return {
        ...i,
        isMatch: normalizedTab && (normalizedItem === normalizedTab || normalizedTab.includes(normalizedItem))
      };
    });

    if (search) {
      items = items.filter(i => 
        (i.title || i.site || '').toLowerCase().includes(search.toLowerCase()) ||
        (i.username || '').toLowerCase().includes(search.toLowerCase())
      );
    }

    // Sort: Matches first, then by title
    return items.sort((a, b) => {
      if (a.isMatch && !b.isMatch) return -1;
      if (!a.isMatch && b.isMatch) return 1;
      return (a.title || a.site || '').localeCompare(b.title || b.site || '');
    });
  }, [vault, search, activeTab.domain, activeTab.url]);

  const suggested = useMemo(() => filtered.filter(i => i.isMatch), [filtered]);
  const others = useMemo(() => filtered.filter(i => !i.isMatch), [filtered]);

  const handleCopy = (id, text, type) => {
    navigator.clipboard.writeText(text);
    setCopiedId(`${id}-${type}`);
    setTimeout(() => setCopiedId(null), 2000);
    toast.success(`${type} copied!`);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this credential?')) return;
    const previousVault = [...vault];
    const newVault = vault.filter(i => i.id !== id);
    
    try {
      await updateVault(newVault);
      toast.success('Deleted successfully');
    } catch (e) {
      console.error('Delete failed:', e);
      updateVault(previousVault, { syncCloud: false }); // Rollback local state
      toast.error('Failed to delete. Rolled back.');
    }
  };

  const handleAutofillAction = async (item) => {
    const result = await triggerAutofill(item, item.site);
    if (result.success) {
      toast.success('Successfully filled!');
    } else {
      const msg = result.error === 'Connection Error' 
        ? 'Connection Error: Please refresh the webpage' 
        : result.error;
      toast.error(msg);
    }
  };

  const savePending = async () => {
    if (!pendingSave) return;
    const newItem = { ...pendingSave, id: crypto.randomUUID() };
    const newVault = [...vault, newItem];
    
    updateVault(newVault);
    setPendingSave(null);

    try {
      await updateVault(newVault);
      toast.success('Login saved!');
    } catch {
      toast.warning('Saved locally, but cloud sync failed.');
    }
  };

  return (
    <div className="premium-extension-dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="brand">
          <div className="brand-glow" />
          <Shield size={22} className="brand-icon" />
          <span>VaultZero</span>
        </div>
        <div className="header-actions">
          <button 
            className="glass-btn" 
            onClick={async () => {
              toast.info('Refreshing vault...');
              await auth.fetchVault();
              toast.success('Vault updated');
            }}
            title="Refresh Vault"
          >
            <RefreshCw size={18} />
          </button>
          {syncing && (
            <div className="sync-indicator spin" title="Syncing with cloud...">
              <RefreshCw size={14} style={{ color: 'var(--brand-primary)' }} />
            </div>
          )}
          <button className="glass-btn" onClick={() => window.location.hash = '#/generator'} title="Password Generator">
            <Zap size={18} />
          </button>
          <button className="glass-btn" onClick={() => window.location.hash = '#/settings'} title="Settings">
            <Settings size={18} />
          </button>
          <button className="glass-btn logout" onClick={() => logout(false)} title="Lock Vault">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="dashboard-scroll-area">
        {/* Pending Save Alert */}
        <AnimatePresence>
          {pendingSave && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="pending-save-banner"
            >
              <div className="banner-content">
                <Info size={16} />
                <span>Save credentials for <strong>{pendingSave.site}</strong>?</span>
              </div>
              <div className="banner-actions">
                <button className="btn-save" onClick={savePending}>Save</button>
                <button className="btn-dismiss" onClick={() => setPendingSave(null)}><X size={14} /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Current Domain Banner */}
        {activeTab.domain && (
          <div className="context-banner">
            <Globe size={14} />
            <span>Active: <strong>{activeTab.domain}</strong></span>
          </div>
        )}

        {/* Search & Add */}
        <div className="search-row">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input 
              type="text" 
              placeholder="Search vault..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="add-btn" onClick={() => setShowModal(true)}>
            <Plus size={20} />
          </button>
        </div>

        {/* Categories */}
        <div className="vault-sections">
          {suggested.length > 0 && (
            <section className="vault-section">
              <h3 className="section-title">Suggested for this site</h3>
              <div className="items-grid">
                {suggested.map(item => (
                  <ItemCard 
                    key={item.id} 
                    item={item} 
                    onFill={handleAutofillAction} 
                    onCopy={handleCopy}
                    onDelete={handleDelete}
                    copiedId={copiedId}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="vault-section">
            <h3 className="section-title">{suggested.length > 0 ? 'Other Passwords' : 'All Passwords'}</h3>
            {filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📂</div>
                <p>No matches found</p>
              </div>
            ) : (
              <div className="items-grid">
                {others.map(item => (
                  <ItemCard 
                    key={item.id} 
                    item={item} 
                    onFill={handleAutofillAction} 
                    onCopy={handleCopy}
                    onDelete={handleDelete}
                    copiedId={copiedId}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <VaultItemModal 
        show={showModal} 
        onHide={() => setShowModal(false)}
        onSave={async (item) => {
          const newItem = { ...item, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
          const newVault = [...vault, newItem];
          try {
            await updateVault(newVault);
            setShowModal(false);
            toast.success('Added and synced to cloud!');
          } catch {
            toast.error('Failed to sync with cloud.');
          }
        }}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

const ItemCard = ({ item, onFill, onCopy, onDelete, copiedId }) => {
  return (
    <motion.div 
      className={`premium-item-card ${item.isMatch ? 'match' : ''}`}
      whileHover={{ scale: 1.01 }}
      layout
    >
      <div className="item-main" onClick={() => onFill(item)}>
        <div className="item-icon-box">
          {item.site ? item.site[0].toUpperCase() : '🔑'}
        </div>
        <div className="item-info">
          <div className="item-title">{item.title || item.site}</div>
          <div className="item-subtitle">{item.username}</div>
        </div>
        <div className="item-zap">
          <Zap size={14} />
        </div>
      </div>
      
      <div className="item-quick-actions">
        <button onClick={(e) => { e.stopPropagation(); onCopy(item.id, item.username, 'Username'); }} title="Copy Username">
          {copiedId === `${item.id}-Username` ? <Check size={14} /> : <UserIcon size={14} />}
        </button>
        <button onClick={(e) => { e.stopPropagation(); onCopy(item.id, item.password, 'Password'); }} title="Copy Password">
          {copiedId === `${item.id}-Password` ? <Check size={14} /> : <Clipboard size={14} />}
        </button>
        <button className="delete-btn" onClick={(e) => { e.stopPropagation(); onDelete(item.id); }} title="Delete" style={{ color: '#ef4444' }}>
          <Trash2 size={14} />
        </button>
      </div>
    </motion.div>
  );
};

export default ExtensionDashboard;
