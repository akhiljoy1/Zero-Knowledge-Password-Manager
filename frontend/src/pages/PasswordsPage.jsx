import React, { useState, useMemo } from 'react';
import Sidebar from '../components/Sidebar';
import VaultItemCard from '../components/VaultItemCard';
import { useAuth } from '../context/AuthContext';
import { Search, SlidersHorizontal } from 'lucide-react';
import { getAlertCount } from '../utils/security';
import { getPasswordStrength } from '../utils/passwordGenerator';
import { triggerAutofill, getActiveTabInfo, normalizeDomain } from '../utils/extensionBridge';

import { useNavigate } from 'react-router-dom';

const PasswordsPage = () => {
  const { vault, updateVault } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const [currentDomain, setCurrentDomain] = useState('');

  const handleDelete = async (id, site) => {
    if (!window.confirm(`Are you sure you want to delete ${site}?`)) return;
    const previousVault = [...vault];
    const newVault = vault.filter(i => i.id !== id);
    try {
      await updateVault(newVault);
    } catch (e) {
      console.error('Delete failed:', e);
      updateVault(previousVault, { syncCloud: false });
    }
  };

  const handleEdit = (item) => {
    navigate(`/dashboard?editId=${item.id}`);
  };

  // ── Extension: Get current tab domain ──
  React.useEffect(() => {
    getActiveTabInfo().then(tab => {
      if (tab.domain) setCurrentDomain(tab.domain);
    });
  }, []);

  const { sanitizedVault, alertCount } = useMemo(() => {
    const sVault = vault.map(item => {
      const { password, ...sanitized } = item;
      const strength = getPasswordStrength(password || '');
      return { 
        ...sanitized, 
        strengthScore: strength.score, 
        strengthLabel: strength.label,
        strengthColor: strength.color
      };
    });
    const count = getAlertCount(vault);
    return { sanitizedVault: sVault, alertCount: count };
  }, [vault]);

  const filtered = useMemo(() => {
    let items = sanitizedVault.filter(i => {
      const matchSearch = (i.site || '').toLowerCase().includes(search.toLowerCase()) ||
                          (i.username || '').toLowerCase().includes(search.toLowerCase());
      
      // If extension: elevate domain matches
      const matchDomain = currentDomain && normalizeDomain(i.site || i.url).includes(currentDomain);
      
      return search ? matchSearch : (currentDomain ? matchDomain : true);
    });
    
    if (sort === 'name') {
      items.sort((a, b) => (a.site || '').localeCompare(b.site || ''));
    } else if (sort === 'newest') {
      items.sort((a, b) => b.createdAt - a.createdAt);
    }
    
    return items;
  }, [sanitizedVault, search, sort, currentDomain]);

  const handleCopyPassword = (id) => {
    const item = vault.find(v => v.id === id);
    return item?.password || '';
  };

  const handleRevealPassword = (id) => {
    const item = vault.find(v => v.id === id);
    return item?.password || '';
  };

  const handleAutofill = async (item) => {
    const success = await triggerAutofill(item, item.site || item.url);
    if (!success) {
      console.warn('Autofill blocked or failed.');
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar alertCount={alertCount} />
      <main className="dashboard-main">
        <div className="dashboard-topbar">
          <div className="topbar-search">
            <span className="topbar-search-icon"><Search size={16} /></span>
            <input 
              type="text" 
              placeholder="Filter passwords..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="ms-auto d-flex gap-2">
            <select 
              className="form-select-sm" 
              style={{ borderRadius: 'var(--radius-pill)', border: '1.5px solid var(--border-color)', padding: '0 1rem' }}
              value={sort}
              onChange={e => setSort(e.target.value)}
            >
              <option value="name">Sort by Name</option>
              <option value="newest">Sort by Newest</option>
            </select>
          </div>
        </div>

        <div className="dashboard-content">
          <h2 className="mb-4" style={{ fontWeight: 800 }}>Vault Items ({filtered.length})</h2>
          <div className="vault-grid">
            {filtered.map(item => (
              <VaultItemCard 
                key={item.id} 
                item={item} 
                onCopy={() => handleCopyPassword(item.id)}
                onReveal={() => handleRevealPassword(item.id)}
                onDelete={handleDelete}
                onEdit={handleEdit}
                onAutofill={() => handleAutofill(vault.find(v => v.id === item.id))}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default PasswordsPage;
