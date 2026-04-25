import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { generatePassword, getPasswordStrength } from '../utils/passwordGenerator';
import { useAuth } from '../context/AuthContext';
import { getAlertCount } from '../utils/security';
import { Copy, RefreshCw, Check, ArrowLeft } from 'lucide-react';
import { isExtension } from '../utils/storage';
import { useNavigate } from 'react-router-dom';

const GeneratorPage = () => {
  const { vault } = useAuth();
  const [options, setOptions] = useState({
    length: 20,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: true
  });
  const [password, setPassword] = useState(() => generatePassword(options));
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const handleGenerate = () => {
    setPassword(generatePassword(options));
    setCopied(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const strength = React.useMemo(() => getPasswordStrength(password), [password]);
  const alertCount = React.useMemo(() => getAlertCount(vault), [vault]);

  return (
    <div className={`dashboard-layout ${isExtension ? 'extension-mode' : ''}`}>
      {!isExtension && <Sidebar alertCount={alertCount} />}
      <main className="dashboard-main">
        {isExtension && (
          <div className="extension-header" style={{ padding: '0.75rem 1rem' }}>
            <button className="icon-btn" onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ArrowLeft size={18} /> <span>Back</span>
            </button>
            <span style={{ fontWeight: 700 }}>Generator</span>
            <div style={{ width: 40 }}></div>
          </div>
        )}
        <div className="dashboard-content" style={isExtension ? { padding: '1rem' } : {}}>
          <div style={{ maxWidth: 600, margin: '0 auto', paddingTop: isExtension ? '1rem' : '4rem' }}>
            <h1 className="mb-2" style={{ fontWeight: 800 }}>Password Generator</h1>
            <p className="text-secondary mb-5">Create strong, secure passwords instantly.</p>

            <div className="glass-card p-4 mb-4">
              <div className="d-flex gap-2 align-items-center mb-3">
                <div style={{ 
                  flex: 1, 
                  background: 'var(--bg-body)', 
                  padding: '1.2rem', 
                  borderRadius: 'var(--radius-md)', 
                  fontSize: '1.4rem', 
                  fontFamily: 'monospace',
                  wordBreak: 'break-all',
                  border: '2px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  textAlign: 'center'
                }}>
                  {password}
                </div>
                <button 
                  className="btn-brand" 
                  style={{ 
                    width: 56, 
                    height: 56, 
                    borderRadius: 'var(--radius-md)', 
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  onClick={handleCopy}
                >
                  {copied ? <Check size={24} /> : <Copy size={24} />}
                </button>
              </div>

              <div className="mb-4">
                <div className="d-flex justify-content-between mb-2">
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Strength: {strength.label}</span>
                </div>
                <div style={{ height: 6, background: 'rgba(0,0,0,0.1)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    width: `${(strength.score / 4) * 100}%`, 
                    background: strength.color, 
                    transition: 'width 0.4s ease' 
                  }} />
                </div>
              </div>

              <button className="btn-outline-brand w-100 py-3" onClick={handleGenerate}>
                <RefreshCw size={18} className="me-2" /> Regenerate
              </button>
            </div>

            <div className="glass-card p-4">
              <h5 className="mb-4" style={{ fontWeight: 700 }}>Customization</h5>
              
              <div className="mb-4">
                <label className="d-flex justify-content-between mb-2">
                  <span style={{ fontWeight: 600 }}>Length: {options.length}</span>
                </label>
                <input 
                  type="range" 
                  min="8" max="64" 
                  value={options.length}
                  onChange={e => setOptions({...options, length: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div className="row g-3">
                {[
                  { id: 'includeUppercase', label: 'Uppercase' },
                  { id: 'includeLowercase', label: 'Lowercase' },
                  { id: 'includeNumbers', label: 'Numbers' },
                  { id: 'includeSymbols', label: 'Symbols' },
                ].map(opt => (
                  <div key={opt.id} className="col-6">
                    <label className="d-flex align-items-center gap-2 cursor-pointer p-2 rounded border" style={{ background: options[opt.id] ? 'rgba(79,70,229,0.05)' : 'transparent' }}>
                      <input 
                        type="checkbox" 
                        checked={options[opt.id]}
                        onChange={e => setOptions({...options, [opt.id]: e.target.checked})}
                      />
                      <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{opt.label}</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default GeneratorPage;
