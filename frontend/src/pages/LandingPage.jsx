import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Lock, Key, Eye, Zap, Globe, CheckCircle, ArrowRight } from 'lucide-react';
import Navbar from '../components/Navbar';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 32 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.7, delay, ease: [0.4, 0, 0.2, 1] },
});

const features = [
  { icon: '🔒', color: 'indigo',  title: 'Zero-Knowledge Encryption',   desc: 'Your master password never leaves your device. We literally cannot see your data — ever.' },
  { icon: '⚡', color: 'cyan',    title: 'AES-256-GCM Vault',           desc: 'Military-grade AES-GCM encryption on every single credential. Browser-native Web Crypto API.' },
  { icon: '🛡️', color: 'emerald', title: 'Breach Detection',            desc: 'Real-time alerts when any of your saved credentials appear in known data breaches.' },
  { icon: '🔑', color: 'violet',  title: 'Password Generator',          desc: 'Generate cryptographically strong, unique passwords for every site with one click.' },
];

const checks = [
  'End-to-end encrypted vault',
  'No plaintext data stored server-side',
  'PBKDF2 key derivation with 250,000 iterations',
  'Automatic vault lock after inactivity',
  'Zero-knowledge master password design',
];

const LandingPage = () => (
  <div className="page-wrapper">
    <Navbar />

    {/* ── Hero ── */}
    <section className="hero-section">
      <div className="container position-relative" style={{ zIndex: 2 }}>
        <div className="row align-items-center g-5">
          <div className="col-lg-6">
            <motion.div {...fadeUp(0)}>
              <div className="hero-badge">
                <span className="dot" />
                Zero-Knowledge Architecture
              </div>
            </motion.div>
            <motion.h1 className="hero-headline" {...fadeUp(0.1)}>
              Your passwords,<br />
              <span className="gradient-text">mathematically safe.</span>
            </motion.h1>
            <motion.p className="hero-subtitle" {...fadeUp(0.2)}>
              VaultZero encrypts everything in your browser before it ever reaches our servers.
              We can't read your data — even if we wanted to.
            </motion.p>
            <motion.div className="d-flex gap-3 flex-wrap" {...fadeUp(0.3)}>
              <Link to="/auth" state={{ tab: 'register' }} className="btn-brand">
                Start Free <ArrowRight size={18} />
              </Link>
              <Link to="/auth" state={{ tab: 'login' }} className="btn-outline-brand">
                Sign In
              </Link>
            </motion.div>
            <motion.div className="mt-4 d-flex gap-4 align-items-center" {...fadeUp(0.4)}>
              {['10k+ users', 'SOC 2 Type II', 'Open Source'].map(label => (
                <span key={label} style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  ✓ {label}
                </span>
              ))}
            </motion.div>
          </div>

          <div className="col-lg-6 d-none d-lg-flex justify-content-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, rotateY: -10 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              transition={{ duration: 1, ease: [0.4, 0, 0.2, 1] }}
              style={{
                background: 'var(--bg-card)',
                backdropFilter: 'blur(20px)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-xl)',
                padding: '2.5rem',
                boxShadow: 'var(--shadow-lg)',
                maxWidth: 400,
                width: '100%',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                🛡 Security Checklist
              </div>
              {checks.map((c, i) => (
                <div key={i} className="d-flex gap-3 align-items-start mb-3">
                  <CheckCircle size={18} style={{ color: 'var(--brand-success)', flexShrink: 0, marginTop: 2 }} />
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c}</span>
                </div>
              ))}
              <div className="mt-4 p-3" style={{ background: 'rgba(79,70,229,0.06)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(79,70,229,0.1)', fontSize: '0.8rem', color: 'var(--brand-primary)', fontWeight: 600 }}>
                💬 "We cannot decrypt your vault. Mathematically guaranteed."
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>

    {/* ── Stats ── */}
    <section className="section-pad" id="security">
      <div className="container">
        <div className="stats-strip">
          <div className="row g-4 text-center">
            {[['10M+', 'Passwords Protected'], ['256-bit', 'AES Encryption'], ['0', 'Breaches Ever'], ['99.99%', 'Uptime SLA']].map(([v, l]) => (
              <div className="col-6 col-lg-3" key={l}>
                <div className="stat-item">
                  <h3>{v}</h3>
                  <p>{l}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* ── Features ── */}
    <section className="section-pad" id="features" style={{ background: 'var(--bg-body)' }}>
      <div className="container">
        <motion.div className="text-center mb-5" {...fadeUp(0)}>
          <div className="hero-badge d-inline-flex mb-3">Why VaultZero?</div>
          <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800 }}>
            Built for security-conscious people
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '1rem auto 0' }}>
            Every feature is designed with the zero-knowledge principle at its core — your data stays yours.
          </p>
        </motion.div>

        <div className="row g-4">
          {features.map((f, i) => (
            <div className="col-md-6 col-lg-3" key={i}>
              <motion.div className="feature-card" {...fadeUp(i * 0.1)}>
                <div className={`feature-icon ${f.color}`}>{f.icon}</div>
                <h4>{f.title}</h4>
                <p>{f.desc}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* ── CTA ── */}
    <section className="section-pad" id="about">
      <div className="container">
        <motion.div
          className="text-center p-5"
          style={{ background: 'var(--bg-banner)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-color)' }}
          {...fadeUp(0)}
        >
          <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, marginBottom: '1rem' }}>
            Your privacy starts now.
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 480, margin: '0 auto 2rem' }}>
            Join thousands of users who trust VaultZero with their most sensitive credentials — for free.
          </p>
          <Link to="/auth" state={{ tab: 'register' }} className="btn-brand">
            Create Your Vault — It's Free <ArrowRight size={18} />
          </Link>
        </motion.div>
      </div>
    </section>

    {/* ── Footer ── */}
    <footer className="site-footer">
      <div className="container">
        <div className="row g-4 mb-4">
          <div className="col-md-4">
            <div className="footer-brand mb-2">VaultZero</div>
            <p style={{ fontSize: '0.88rem', lineHeight: 1.7 }}>
              Zero-knowledge password manager. Your data is encrypted before it leaves your browser.
            </p>
          </div>
          {[
            { heading: 'Product', links: ['Features', 'Security', 'Pricing', 'Changelog'] },
            { heading: 'Company', links: ['About', 'Blog', 'Careers', 'Press'] },
          ].map(col => (
            <div className="col-6 col-md-4" key={col.heading}>
              <div style={{ fontWeight: 700, color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '1rem' }}>{col.heading}</div>
              {col.links.map(l => <div key={l} style={{ marginBottom: '0.5rem' }}><a href="#">{l}</a></div>)}
            </div>
          ))}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: '0.8rem' }}>
          <span>© 2025 VaultZero. All rights reserved.</span>
          <span>Open Source · Privacy First · Zero Knowledge</span>
        </div>
      </div>
    </footer>
  </div>
);

export default LandingPage;
