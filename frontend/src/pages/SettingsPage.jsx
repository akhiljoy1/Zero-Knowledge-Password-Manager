import React from 'react';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { Download, Trash2, ArrowLeft, LogOut, Moon, Sun, KeyRound, Eye, EyeOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { getAlertCount } from '../utils/security';
import { isExtension } from '../utils/storage';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

const ChangePasswordForm = () => {
  const { changeMasterPassword } = useAuth();
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState(false);
  const [showPass, setShowPass] = React.useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Master password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      await changeMasterPassword(currentPassword, newPassword);
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setIsExpanded(false);
        setSuccess(false);
      }, 3000);
    } catch (err) {
      setError(err.message || 'Failed to change master password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`p-3 rounded border mb-3 ${isExpanded ? 'bg-light-soft' : ''}`} style={{ borderColor: 'var(--border-color)', background: isExpanded ? 'rgba(99, 102, 241, 0.03)' : 'transparent' }}>
      <div className="d-flex justify-content-between align-items-center">
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Master Password</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Update your vault encryption key</div>
        </div>
        <button 
          onClick={() => setIsExpanded(!isExpanded)} 
          className="btn-outline-brand px-3 py-1"
          style={{ fontSize: '0.8rem', borderRadius: 'var(--radius-sm)' }}
        >
          {isExpanded ? 'Cancel' : 'Update'}
        </button>
      </div>

      {isExpanded && (
        <form onSubmit={handleSubmit} className="mt-4 pt-3 border-top settings-form" style={{ borderColor: 'rgba(0,0,0,0.05)' }}>
          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 py-2" style={{ fontSize: '0.85rem' }}>
              <AlertCircle size={16} /> {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success d-flex align-items-center gap-2 py-2" style={{ fontSize: '0.85rem' }}>
              <CheckCircle2 size={16} /> Master password updated successfully!
            </div>
          )}

          <div className="mb-3">
            <label className="form-label small fw-bold">Current Master Password</label>
            <input 
              type={showPass ? "text" : "password"} 
              className="form-control form-control-sm" 
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              required
            />
          </div>

          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="form-label small fw-bold">New Password</label>
              <input 
                type={showPass ? "text" : "password"} 
                className="form-control form-control-sm" 
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Min 8 chars"
                required
              />
            </div>
            <div className="col-6">
              <label className="form-label small fw-bold">Confirm</label>
              <input 
                type={showPass ? "text" : "password"} 
                className="form-control form-control-sm" 
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repeat new"
                required
              />
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center">
            <button type="button" onClick={() => setShowPass(!showPass)} className="btn btn-link btn-sm text-secondary text-decoration-none p-0 d-flex align-items-center gap-1" style={{ fontSize: '0.75rem' }}>
              {showPass ? <EyeOff size={12} /> : <Eye size={12} />} {showPass ? 'Hide' : 'Show'}
            </button>
            <button type="submit" className="btn-brand btn-sm" disabled={loading}>
              {loading ? <Loader2 size={14} className="spin-icon me-2" /> : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

const SettingsPage = () => {
  const { 
    email, vault, logout, 
    autoLock, clearClipboard, toggleAutoLock, toggleClearClipboard,
    deleteAccount
  } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const alertCount = React.useMemo(() => getAlertCount(vault), [vault]);

  const handleDeleteAccount = async () => {
    if (window.confirm("Are you absolutely sure you want to delete your account? This action cannot be undone and all your encrypted data will be permanently erased.")) {
      try {
        await deleteAccount();
      } catch (e) {
        console.error("Failed to delete account:", e);
        alert("Failed to delete account. Please ensure you are online and try again.");
      }
    }
  };

  const handleExport = () => {
    const data = JSON.stringify(vault, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vault-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`dashboard-layout ${isExtension ? 'extension-mode' : ''}`}>
      {!isExtension && <Sidebar alertCount={alertCount} />}
      
      <main className="dashboard-main">
        {isExtension && (
          <div className="extension-header" style={{ padding: '0.75rem 1rem' }}>
            <button className="icon-btn" onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <ArrowLeft size={18} /> <span>Back</span>
            </button>
            <span style={{ fontWeight: 700 }}>Settings</span>
            <div style={{ width: 40 }}></div>
          </div>
        )}

        <div className="dashboard-content" style={isExtension ? { padding: '1rem' } : {}}>
          <div style={{ maxWidth: 600, margin: '0 auto', paddingTop: isExtension ? '1rem' : '4rem' }}>
            {!isExtension && (
              <>
                <h1 className="mb-2" style={{ fontWeight: 800 }}>Settings</h1>
                <p className="text-secondary mb-5">Manage your account and vault preferences.</p>
              </>
            )}

            {/* Appearance Section */}
            <div className="glass-card p-4 mb-4 border-primary">
              <div className="d-flex align-items-center gap-3 mb-3">
                <div className="item-icon-box" style={{ background: 'rgba(99, 102, 241, 0.1)' }}>
                  {isDark ? <Moon size={20} style={{ color: '#6366f1' }} /> : <Sun size={20} style={{ color: '#6366f1' }} />}
                </div>
                <div>
                  <h5 className="mb-0" style={{ fontWeight: 700 }}>Appearance</h5>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: 0 }}>Customize how VaultZero looks for you</p>
                </div>
              </div>
              
              <div className="d-flex justify-content-between align-items-center p-3 rounded border" style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'var(--border-color)' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Dark Mode</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{isDark ? 'Turn the lights off' : 'Keep it bright'}</div>
                </div>
                <div className="form-check form-switch">
                  <input 
                    className="form-check-input" 
                    type="checkbox" 
                    checked={isDark} 
                    onChange={toggleTheme}
                    style={{ cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            <div className="glass-card p-4 mb-4">
              <h5 className="mb-4" style={{ fontWeight: 700 }}>Security</h5>
              
              {/* Master Password Update integrated here */}
              <ChangePasswordForm />

              <div className="d-flex justify-content-between align-items-center mb-4 p-3 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Auto-lock</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Lock vault after 15 minutes of inactivity</div>
                </div>
                <div className="form-check form-switch">
                  <input 
                    className="form-check-input" 
                    type="checkbox" 
                    checked={autoLock} 
                    onChange={toggleAutoLock}
                    style={{ cursor: 'pointer' }}
                  />
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center p-3 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Clear Clipboard</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Auto-clear copied passwords after 30s</div>
                </div>
                <div className="form-check form-switch">
                  <input 
                    className="form-check-input" 
                    type="checkbox" 
                    checked={clearClipboard} 
                    onChange={toggleClearClipboard}
                    style={{ cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            <div className="glass-card p-4 mb-4">
              <h5 className="mb-4" style={{ fontWeight: 700 }}>Vault Management</h5>
              
              <button className="btn-outline-brand w-100 mb-3 d-flex align-items-center justify-content-center gap-2 py-2" onClick={handleExport}>
                <Download size={18} /> Export Vault (JSON)
              </button>
              
              {isExtension ? (
                 <button 
                  className="btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-2 py-2" 
                  onClick={() => logout(true)}
                  style={{ borderRadius: 'var(--radius-md)', fontWeight: 600 }}
                 >
                    <LogOut size={18} /> Log out (Clear Local Data)
                 </button>
              ) : (
                <button 
                  className="btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-2 py-2"
                  onClick={handleDeleteAccount}
                >
                  <Trash2 size={18} /> Delete My Account
                </button>
              )}
            </div>

            <div className="text-center mt-4">
              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Logged in as <strong>{email}</strong></span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SettingsPage;
