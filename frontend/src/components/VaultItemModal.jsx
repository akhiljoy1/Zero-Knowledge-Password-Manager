import React, { useState, useEffect, useRef } from 'react';
import { Modal } from 'react-bootstrap';
import { RefreshCw, Eye, EyeOff, Loader2, AlertTriangle } from 'lucide-react';
import { generatePassword, getPasswordStrength } from '../utils/passwordGenerator';
import { checkPasswordBreach } from '../utils/breachCheck';

const VaultItemModal = ({ show, onHide, onSave, editItem, syncing }) => {
  const [form,     setForm]     = useState({ site: '', username: '', password: '', url: '', notes: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  
  const [breach, setBreach] = useState({ breached: false, count: 0, loading: false });
  const breachTimer = useRef(null);

  useEffect(() => {
    if (show) {
      setShowPass(false);
      setBreach({ breached: false, count: 0, loading: false });
      if (editItem) {
        setForm({
          site:     editItem.site     || editItem.title || '',
          username: editItem.username || '',
          password: editItem.password || '',
          url:      editItem.url      || '',
          notes:    editItem.notes    || '',
        });
        if (editItem.breached) {
          setBreach({ breached: true, count: editItem.breachCount || 0, loading: false });
        }
      } else {
        setForm({ site: '', username: '', password: '', url: '', notes: '' });
      }
    }
  }, [editItem, show]);

  // Breach Check with Debounce
  useEffect(() => {
    if (!form.password || form.password.length < 4) {
      setBreach({ breached: false, count: 0, loading: false });
      return;
    }

    if (breachTimer.current) clearTimeout(breachTimer.current);
    
    setBreach(prev => ({ ...prev, loading: true }));
    
    breachTimer.current = setTimeout(async () => {
      const res = await checkPasswordBreach(form.password);
      setBreach({ ...res, loading: false });
    }, 500);

    return () => clearTimeout(breachTimer.current);
  }, [form.password]);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.site.trim() || !form.username.trim()) return;

    setLoading(true);
    try {
      const item = {
        id:          editItem?.id || crypto.randomUUID(),
        site:        form.site.trim(),
        username:    form.username.trim(),
        password:    form.password,
        url:         form.url.trim(),
        notes:       form.notes.trim(),
        createdAt:   editItem?.createdAt || Date.now(),
        breached:    breach.breached,
        breachCount: breach.count
      };
      await onSave(item);
    } finally {
      setLoading(false);
    }
  };

  const strength = getPasswordStrength(form.password);

  return (
    <Modal show={show} onHide={onHide} centered size="md">
      <Modal.Header closeButton>
        <Modal.Title style={{ fontFamily: 'Sora, sans-serif', fontSize: '1.2rem', fontWeight: 700 }}>
          {editItem ? '✏️ Edit Credential' : '🔐 Add New Credential'}
        </Modal.Title>
      </Modal.Header>

      <form onSubmit={handleSave} autoComplete="off">
        <Modal.Body>
          {/* Site */}
          <div className="form-field">
            <label>Site / App Name *</label>
            <div className="position-relative">
              <span className="field-icon">🏷️</span>
              <input
                value={form.site}
                onChange={e => set('site', e.target.value)}
                placeholder="e.g. GitHub"
                required
              />
            </div>
          </div>

          {/* Username */}
          <div className="form-field">
            <label>Username / Email *</label>
            <div className="position-relative">
              <span className="field-icon">👤</span>
              <input
                value={form.username}
                onChange={e => set('username', e.target.value)}
                placeholder="user@example.com"
                autoComplete="off"
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-field">
            <label>Password</label>
            <div className="position-relative d-flex gap-2 align-items-center">
              <span className="field-icon">🔑</span>
              <input
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={e => set('password', e.target.value)}
                placeholder="Enter or generate…"
                autoComplete="new-password"
                className="flex-grow-1"
                style={{ paddingRight: '3rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPass(p => !p)}
                style={{ position: 'absolute', right: 52, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button
                type="button"
                onClick={() => set('password', generatePassword({ length: 20 }))}
                title="Generate strong password"
                style={{ minWidth: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'rgba(79,70,229,0.1)', border: '1px solid rgba(79,70,229,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand-primary)', flexShrink: 0 }}
              >
                <RefreshCw size={14} />
              </button>
            </div>
            
            {/* Breach Status & Strength */}
            {form.password.length > 0 && (
              <div style={{ marginTop: '0.5rem' }}>
                <div style={{ height: 4, background: 'rgba(0,0,0,0.1)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    width: `${(strength.score / 4) * 100}%`, 
                    background: breach.breached ? 'var(--brand-danger)' : strength.color, 
                    borderRadius: 999, transition: 'width 0.3s ease' 
                  }} />
                </div>
                
                <div className="d-flex flex-wrap justify-content-between align-items-center mt-2 gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <span style={{ fontSize: '0.72rem', color: breach.breached ? 'var(--brand-danger)' : strength.color, fontWeight: 700 }}>
                      {breach.breached ? 'Compromised' : strength.label}
                    </span>
                    {breach.loading && <Loader2 size={12} className="spin-icon text-muted" />}
                  </div>

                  {breach.breached && (
                    <div className="d-flex align-items-center gap-1 text-danger" style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                      <AlertTriangle size={12} />
                      <span>Found in {breach.count.toLocaleString()} breaches</span>
                    </div>
                  )}
                  
                  {!breach.breached && !breach.loading && strength.score < 3 && (
                    <div className="text-muted" style={{ fontSize: '0.65rem' }}>Consider a stronger password.</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* URL */}
          <div className="form-field">
            <label>Website URL (optional)</label>
            <div className="position-relative">
              <span className="field-icon">🌐</span>
              <input
                value={form.url}
                onChange={e => set('url', e.target.value)}
                placeholder="https://github.com"
                type="url"
              />
            </div>
          </div>

          {/* Notes */}
          <div className="form-field">
            <label>Notes (optional)</label>
            <textarea
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Any extra details…"
              rows={3}
              style={{ width: '100%', padding: '0.9rem 1rem', background: 'var(--bg-body)', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontSize: '0.95rem', outline: 'none', resize: 'vertical', fontFamily: 'Inter, sans-serif', color: 'var(--text-primary)' }}
            />
          </div>
        </Modal.Body>

        <Modal.Footer>
          <button type="button" className="btn-outline-brand" style={{ padding: '0.55rem 1.25rem', fontSize: '0.9rem' }} onClick={onHide}>
            Cancel
          </button>
          <button type="submit" className="btn-brand" style={{ padding: '0.55rem 1.5rem', fontSize: '0.9rem' }} disabled={loading || syncing || breach.loading}>
            {loading || syncing
              ? <><Loader2 size={16} className="spin-icon" /> Encrypting…</>
              : editItem ? 'Save Changes' : 'Add to Vault'
            }
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default VaultItemModal;
