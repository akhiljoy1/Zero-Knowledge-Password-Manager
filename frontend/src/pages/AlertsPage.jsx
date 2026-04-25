import React, { useMemo } from 'react';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import VaultItemCard from '../components/VaultItemCard';
import { ShieldCheck, AlertCircle, Zap, Lock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { 
  isBreached, 
  isWeak, 
  getReusedPasswords, 
  getAlertCount 
} from '../utils/security';
import { getPasswordStrength } from '../utils/passwordGenerator';

const AlertsPage = ({ onFix }) => {
  const { vault, email } = useAuth();
  const navigate = useNavigate();

  const { compromised, weak, reused, alertCount, sanitizedVault } = useMemo(() => {
    if (!Array.isArray(vault)) return { compromised: [], weak: [], reused: [], alertCount: 0, sanitizedVault: [] };

    // Sanitization and security prep
    const sVault = vault.map(item => {
      const { password, ...sanitized } = item;
      const strength = getPasswordStrength(password || '');
      return { 
        ...sanitized, 
        strengthScore: strength.score, 
        strengthLabel: strength.label,
        strengthColor: strength.label.toLowerCase()
      };
    });

    const compromised = sVault.filter(i => isBreached(i));
    const weak = sVault.filter(i => !isBreached(i) && i.strengthScore < 2);
    
    const reusedGroups = getReusedPasswords(vault);
    const reusedIds = new Set(reusedGroups.flat());
    const reused = sVault.filter(i => 
      reusedIds.has(i.id) && !isBreached(i) && i.strengthScore >= 2
    );

    const alertCount = getAlertCount(vault);

    return { compromised, weak, reused, alertCount, sanitizedVault: sVault };
  }, [vault]);

  const handleCopyPassword = (id) => {
    const item = vault.find(v => v.id === id);
    return item?.password || '';
  };

  const handleRevealPassword = (id) => {
    const item = vault.find(v => v.id === id);
    return item?.password || '';
  };

  const handleFixInternal = (item) => {
    if (!item?.id) return;
    
    // Find original item with password for fixing/editing
    const originalItem = vault.find(v => v.id === item.id);

    if (onFix) {
      onFix(originalItem);
    } else {
      navigate(`/dashboard?editId=${item.id}`, { 
        state: { fixItem: originalItem },
        replace: false 
      });
    }
  };

  return (
    <div className="dashboard-container">
      <Sidebar email={email} vaultCount={vault.length} alertCount={alertCount} />

      <main className="dashboard-main">
        <div className="dashboard-content">
          <div style={{ maxWidth: 900, margin: '0 auto' }}>
            <header className="mb-5">
              <h1 style={{ fontWeight: 800, fontSize: '2.2rem', letterSpacing: '-0.02em' }}>Security Center</h1>
              <p className="text-secondary">
                {alertCount === 0
                  ? "Your vault is looking great! No immediate threats found."
                  : `We identified ${alertCount} items that need your attention to protect your digital identity.`}
              </p>
            </header>

            {alertCount === 0 ? (
              <div className="glass-card p-5 text-center animate-fade-in">
                <div style={{
                  width: 100, height: 100,
                  background: 'linear-gradient(135deg, rgba(16,185,129,0.1) 0%, rgba(5,150,105,0.05) 100%)',
                  color: 'var(--brand-success)',
                  borderRadius: '30px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 2rem',
                  boxShadow: '0 10px 20px rgba(16,185,129,0.1)'
                }}>
                  <ShieldCheck size={48} />
                </div>
                <h2 style={{ fontWeight: 800, marginBottom: '0.75rem' }}>Perfect Defense</h2>
                <p className="text-secondary mx-auto" style={{ maxWidth: 400 }}>
                  Excellent! No compromised, weak, or reused passwords found.
                  Your vault health is at its peak.
                </p>
              </div>
            ) : (
              <div className="d-flex flex-column gap-5">

                {/* HIGH PRIORITY: COMPROMISED */}
                {compromised.length > 0 && (
                  <div className="alert-group">
                    <div className="d-flex align-items-center gap-3 mb-4">
                      <div className="priority-tag high">HIGH PRIORITY</div>
                      <h3 style={{ fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>Compromised Passwords</h3>
                      <span className="count-badge danger">{compromised.length}</span>
                    </div>

                    <div className="risk-banner high mb-4">
                      <AlertCircle size={20} />
                      <div>
                        <strong>Critical Breach Detected:</strong> These passwords have appeared in public data leaks.
                        Change them immediately to prevent unauthorized access.
                      </div>
                    </div>

                    <div className="d-flex flex-column gap-3">
                      {compromised.map(item => (
                        <div key={item.id} className="position-relative">
                          <VaultItemCard 
                            item={item} 
                            onCopy={() => handleCopyPassword(item.id)}
                            onReveal={() => handleRevealPassword(item.id)}
                            onCopyToast={(m) => console.log(m)}
                          />
                          <button 
                            className="btn-fix-alert high"
                            onClick={() => handleFixInternal(item)}
                          >
                            Update Now <ArrowRight size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* MEDIUM PRIORITY: WEAK */}
                {weak.length > 0 && (
                  <div className="alert-group">
                    <div className="d-flex align-items-center gap-3 mb-4">
                      <div className="priority-tag medium">MEDIUM RISK</div>
                      <h3 style={{ fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>Weak Passwords</h3>
                      <span className="count-badge warning">{weak.length}</span>
                    </div>

                    <div className="risk-banner medium mb-4">
                      <Zap size={20} />
                      <div>
                        <strong>Vulnerable Security:</strong> These passwords are too simple and could be cracked easily.
                        Use our <strong>Secure Generator</strong> to create a strong passphrase.
                      </div>
                    </div>

                    <div className="d-flex flex-column gap-3">
                      {weak.map(item => (
                        <div key={item.id} className="position-relative">
                          <VaultItemCard 
                            item={item} 
                            onCopy={() => handleCopyPassword(item.id)}
                            onReveal={() => handleRevealPassword(item.id)}
                          />
                          <button 
                            className="btn-fix-alert medium"
                            onClick={() => handleFixInternal(item)}
                          >
                            Harden Password <ArrowRight size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* LOW PRIORITY: REUSED */}
                {reused.length > 0 && (
                  <div className="alert-group">
                    <div className="d-flex align-items-center gap-3 mb-4">
                      <div className="priority-tag low">LOW RISK</div>
                      <h3 style={{ fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>Reused Passwords</h3>
                      <span className="count-badge info">{reused.length}</span>
                    </div>

                    <div className="risk-banner info mb-4">
                      <Lock size={20} />
                      <div>
                        <strong>Credential Stuffing Risk:</strong> Using the same password across multiple sites increases risk.
                        Aim for 100% unique passwords.
                      </div>
                    </div>

                    <div className="d-flex flex-column gap-3">
                      {reused.map(item => (
                        <div key={item.id} className="position-relative">
                          <VaultItemCard 
                            item={item} 
                            onCopy={() => handleCopyPassword(item.id)}
                            onReveal={() => handleRevealPassword(item.id)}
                          />
                          <button 
                            className="btn-fix-alert low"
                            onClick={() => handleFixInternal(item)}
                          >
                            Make Unique <ArrowRight size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}
          </div>
        </div>
      </main>

      <style>{`
        .priority-tag {
          font-size: 0.65rem;
          font-weight: 800;
          padding: 4px 10px;
          border-radius: 6px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }
        .priority-tag.high { background: #fee2e2; color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.2); }
        .priority-tag.medium { background: #fff7ed; color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.2); }
        .priority-tag.low { background: #f0f9ff; color: #0ea5e9; border: 1px solid rgba(14, 165, 233, 0.2); }

        .count-badge {
          padding: 2px 10px;
          border-radius: 999px;
          font-size: 0.8rem;
          font-weight: 700;
        }
        .count-badge.danger { background: #ef4444; color: white; }
        .count-badge.warning { background: #f59e0b; color: white; }
        .count-badge.info { background: #0ea5e9; color: white; }

        .risk-banner {
          display: flex;
          gap: 1.25rem;
          padding: 1.25rem 1.5rem;
          border-radius: var(--radius-lg);
          font-size: 0.9rem;
          line-height: 1.6;
          align-items: center;
        }
        .risk-banner.high { background: rgba(239, 68, 68, 0.05); border: 1px solid rgba(239, 68, 68, 0.1); color: #7f1d1d; }
        .risk-banner.medium { background: rgba(245, 158, 11, 0.05); border: 1px solid rgba(245, 158, 11, 0.1); color: #78350f; }
        .risk-banner.info { background: rgba(14, 165, 233, 0.05); border: 1px solid rgba(14, 165, 233, 0.1); color: #0c4a6e; }

        .btn-fix-alert {
          position: absolute;
          right: 1.5rem;
          top: 50%;
          transform: translateY(-50%);
          padding: 0.5rem 1rem;
          border-radius: var(--radius-pill);
          font-size: 0.75rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          border: 1px solid transparent;
          cursor: pointer;
          transition: all 0.2s ease;
          z-index: 10;
        }
        .btn-fix-alert.high { background: #ef4444; color: white; }
        .btn-fix-alert.high:hover { background: #dc2626; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.2); }
        
        .btn-fix-alert.medium { background: #f59e0b; color: white; }
        .btn-fix-alert.medium:hover { background: #d97706; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.2); }
        
        .btn-fix-alert.low { background: #0ea5e9; color: white; }
        .btn-fix-alert.low:hover { background: #0284c7; box-shadow: 0 4px 12px rgba(14, 165, 233, 0.2); }

        .vault-item-card { padding-right: 10rem !important; }

        .animate-fade-in {
          animation: fadeIn 0.8s ease-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default AlertsPage;
