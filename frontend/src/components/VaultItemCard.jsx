import React, { useState, useRef, useEffect } from 'react';
import { Eye, EyeOff, Copy, Edit2, Trash2, ExternalLink, AlertTriangle, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const getSiteIcon = (site = '') => {
  const icons = {
    github: '🐙', google: '🔍', aws: '☁️', amazon: '📦',
    figma: '🎨', slack: '💬', twitter: '🐦', facebook: '👤',
    linkedin: '💼', notion: '📝', stripe: '💳', cloudflare: '🌐',
    discord: '🎮', netflix: '🎬', spotify: '🎵', apple: '🍎',
  };

  const lower = (site || '').toLowerCase();

  for (const [key, icon] of Object.entries(icons)) {
    if (lower.includes(key)) return icon;
  }

  return '🔑';
};

const VaultItemCard = ({ item = {}, onEdit, onDelete, onCopyToast, onCopy, onReveal, onAutofill }) => {
  const { clearClipboard } = useAuth();
  const [showPass, setShowPass] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revealedPass, setRevealedPass] = useState('');
  const clipboardTimer = useRef(null);

  const isExtension = typeof chrome !== 'undefined' && chrome?.tabs;

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (clipboardTimer.current) {
          try { navigator.clipboard.writeText(' '); } catch { /* ignore */ }
          clearTimeout(clipboardTimer.current);
          clipboardTimer.current = null;
        }
        setShowPass(false);
        setRevealedPass('');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (clipboardTimer.current) clearTimeout(clipboardTimer.current);
    };
  }, []);

  const icon = item?.icon || getSiteIcon(item?.site || item?.title || '');
  const isBreached = !!item?.breached;

  const handleCopy = async () => {
    if (!onCopy) return;
    const password = await onCopy();
    if (!password) return;

    if (clipboardTimer.current) clearTimeout(clipboardTimer.current);

    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      if (clearClipboard) {
        if (onCopyToast) onCopyToast("Password copied. Clipboard clears in 30s");
        clipboardTimer.current = setTimeout(() => {
          try { navigator.clipboard.writeText(' '); } catch { /* ignore */ }
          clipboardTimer.current = null;
        }, 30000);
      } else {
        if (onCopyToast) onCopyToast("Password copied.");
      }
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  const handleToggleReveal = async () => {
    if (showPass) {
      setShowPass(false);
      setRevealedPass('');
    } else {
      if (onReveal) {
        const password = await onReveal();
        setRevealedPass(password);
        setShowPass(true);
      }
    }
  };

  return (
    <div className={`vault-item-card ${isBreached ? 'breached' : ''}`}>
      <div className="vault-item-icon">{icon}</div>

      <div className="vault-item-info">
        <div className="vault-item-name">
          {item?.site || item?.title || 'Untitled'}
          {isBreached && (
            <span className="breach-badge">
              <AlertTriangle size={10} /> Compromised
            </span>
          )}
        </div>

        <div className="vault-item-username">
          {item?.username || '—'}
        </div>

        {showPass && (
          <div className="reveal-password" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'monospace', marginTop: 4, letterSpacing: '0.05em' }}>
            {revealedPass || '(no password)'}
          </div>
        )}
      </div>

      <div className="vault-item-strength">
        <div className="strength-label" style={{ color: isBreached ? 'var(--brand-danger)' : (item.strengthColor || 'gray') }}>
          {isBreached ? 'Level: Vulnerable' : (item.strengthLabel || 'Weak')}
        </div>
        <div className="strength-bar-wrap">
          <div className="strength-bar" style={{ width: `${((item.strengthScore || 0) / 4) * 100}%`, background: isBreached ? 'var(--brand-danger)' : (item.strengthColor || 'gray') }} />
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          {isBreached ? `Found in ${item.breachCount || 0} breaches` : `Score: ${item.strengthScore || 0}/4`}
        </div>
      </div>

      <div className="vault-item-actions">
        {isExtension && (
          <button
            className="action-btn"
            title="Autofill in current tab"
            style={{ color: 'var(--brand-primary)' }}
            onClick={() => onAutofill && onAutofill(item)}
          >
            <Zap size={15} />
          </button>
        )}

        {item?.url && (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="action-btn" title="Open site">
            <ExternalLink size={15} />
          </a>
        )}

        <button className="action-btn" title={showPass ? 'Hide password' : 'Show password'} onClick={handleToggleReveal}>
          {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>

        <button
          className="action-btn"
          title={copied ? 'Copied!' : 'Copy password'}
          onClick={handleCopy}
          style={copied ? { background: 'var(--brand-success)', color: '#fff', borderColor: 'var(--brand-success)' } : {}}
        >
          <Copy size={15} />
        </button>

        <button className="action-btn" title="Edit credential" onClick={() => onEdit && onEdit(item)}>
          <Edit2 size={15} />
        </button>

        <button className="action-btn" title="Delete credential" style={{ color: 'var(--brand-danger)' }} onClick={() => onDelete && onDelete(item.id, item.site || item.title)}>
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
};

export default VaultItemCard;