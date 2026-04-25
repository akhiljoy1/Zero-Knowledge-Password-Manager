import React, { useState, useRef, useEffect } from 'react';
import { Eye, EyeOff, Copy, Edit2, Trash2, ExternalLink, AlertTriangle, Zap } from 'lucide-react';
import { getPasswordStrength } from '../utils/passwordGenerator';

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

const VaultItemCard = ({ item = {}, onEdit, onDelete, onCopyToast, onAutofill }) => {
  const [showPass, setShowPass] = useState(false);
  const [copied, setCopied] = useState(false);
  const clipboardTimer = useRef(null);

  const isExtension = typeof chrome !== 'undefined' && chrome?.tabs;

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && clipboardTimer.current) {
        try {
          navigator.clipboard.writeText(' ');
        } catch (err) {
          console.error('Failed to clear clipboard on hide:', err);
        }
        clearTimeout(clipboardTimer.current);
        clipboardTimer.current = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (clipboardTimer.current) {
        clearTimeout(clipboardTimer.current);
      }
    };
  }, []);

  const password = item?.password || '';
  const strengthInfo = getPasswordStrength(password || '');
  const icon = item?.icon || getSiteIcon(item?.site || item?.title || '');
  
  const isBreached = !!item?.breached;

  const handleCopy = () => {
    if (!password) return;
    if (clipboardTimer.current) clearTimeout(clipboardTimer.current);

    try {
      navigator.clipboard.writeText(password).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        if (onCopyToast) onCopyToast("Password copied. Clipboard clears in 30s");

        clipboardTimer.current = setTimeout(() => {
          try { navigator.clipboard.writeText(' '); } catch (e) {}
          clipboardTimer.current = null;
        }, 30000);
      });
    } catch (err) {}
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
            {password || '(no password)'}
          </div>
        )}
      </div>

      <div className="vault-item-strength">
        <div className="strength-label" style={{ color: isBreached ? 'var(--brand-danger)' : strengthInfo.color }}>
          {isBreached ? 'Level: Vulnerable' : strengthInfo.label}
        </div>
        <div className="strength-bar-wrap">
          <div className="strength-bar" style={{ width: `${(strengthInfo.score / 4) * 100}%`, background: isBreached ? 'var(--brand-danger)' : strengthInfo.color }} />
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          {isBreached ? `Found in ${item.breachCount || 0} breaches` : `Score: ${strengthInfo.score}/4`}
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

        <button className="action-btn" title={showPass ? 'Hide password' : 'Show password'} onClick={() => setShowPass(prev => !prev)}>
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