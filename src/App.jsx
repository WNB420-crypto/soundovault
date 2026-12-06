import React, { useState, useEffect } from 'react';
import BrandLanding from './components/BrandLanding.jsx';
import WorkspaceShell from './components/WorkspaceShell.jsx';
import redesignCSS from './components/redesign.css?raw';
import { parseMetric, formatStreams, formatValue } from './data/metrics.js';
import { CSS, Icon, SoundoVaultLogo, ToastProvider, useToast, Field } from './components/shared.jsx';
import { getSplashStats } from './data/index.js';
import { AdminLogin, ArtistLogin, PendingSignature } from './components/Login.jsx';
import { useAdmin } from './hooks/useAdmin.js';
import { useArtist } from './hooks/useArtist.js';
import { supabase } from './lib/supabase.js';
import {
  PortalOverview, PortalMessaging, PortalAnalytics, PortalDeals,
  PortalInvoices, PortalContracts, PortalSocials, PortalAI,
  PortalReferrals, PortalWeeklyReport, PortalNotifications, PortalProfile
} from './pages/portal.jsx';
import {
  AdminOverview, AdminRoster, AdminDeals, AdminProspects,
  AdminApplications, AdminFinancial, AdminMessages, AdminPublicRoster, AdminAISection,
  AddDealModal, AddArtistModal
} from './pages/admin.jsx';

// ── Inject CSS ─────────────────────────────────────────────────────────────────
function InjectCSS() {
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = CSS + "\n" + redesignCSS;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);
  return null;
}

// ── Splash Page ────────────────────────────────────────────────────────────────
function SplashPage({ onArtistLogin, onAdminLogin, onApply }) {
  const [stats, setStats] = useState([
    { value: '—', label: 'Signed Artists' },
    { value: '—', label: 'Total Streams' },
    { value: '—', label: 'Deal Value' },
    { value: '—', label: 'Active Deals' },
  ]);

  useEffect(() => {
    getSplashStats().then(({ signedArtists, dealValue }) => {
      setStats([
        { value: String(signedArtists), label: 'Signed Artists' },
        { value: '—', label: 'Total Streams' },
        { value: formatValue(dealValue), label: 'Deal Value' },
        { value: '—', label: 'Active Deals' },
      ]);
    }).catch(() => {}); // fail silently if Supabase not configured yet
  }, []);

  return <BrandLanding stats={stats} onArtistLogin={onArtistLogin} onApply={onApply} onLegacy={onAdminLogin} />;
}

// ── Artist Portal Shell ────────────────────────────────────────────────────────
function ArtistPortal({ artist, onLogout }) {
  const [localArtist, setLocalArtist] = useState(artist);
  const [tab, setTab] = useState('overview');

  // Keep local state in sync if parent artist prop changes
  useEffect(() => { setLocalArtist(artist); }, [artist]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'analytics', label: 'Analytics', icon: 'chart' },
    { id: 'deals', label: 'Deals', icon: 'briefcase' },
    { id: 'messages', label: 'Messages', icon: 'msg' },
    { id: 'invoices', label: 'Invoices', icon: 'file' },
    { id: 'contracts', label: 'Contracts', icon: 'shield' },
    { id: 'socials', label: 'Social Links', icon: 'globe' },
    { id: 'ai', label: 'AI Tools', icon: 'zap' },
    { id: 'referrals', label: 'Referrals', icon: 'gift' },
    { id: 'report', label: 'Weekly Report', icon: 'report' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
    { id: 'profile', label: 'Profile', icon: 'user' },
  ];

  function renderTab() {
    const props = { artist: localArtist, onUpdate: setLocalArtist };
    switch (tab) {
      case 'overview': return <PortalOverview {...props} onTab={setTab} />;
      case 'analytics': return <PortalAnalytics {...props} />;
      case 'deals': return <PortalDeals {...props} />;
      case 'messages': return <PortalMessaging {...props} />;
      case 'invoices': return <PortalInvoices {...props} />;
      case 'contracts': return <PortalContracts {...props} />;
      case 'socials': return <PortalSocials {...props} />;
      case 'ai': return <PortalAI {...props} />;
      case 'referrals': return <PortalReferrals {...props} />;
      case 'report': return <PortalWeeklyReport {...props} />;
      case 'notifications': return <PortalNotifications {...props} />;
      case 'profile': return <PortalProfile {...props} />;
      default: return null;
    }
  }

  return <WorkspaceShell tabs={tabs} tab={tab} onTab={setTab} onLogout={onLogout} name={localArtist?.name ?? 'Artist'}>{renderTab()}</WorkspaceShell>;
}

// ── Admin Dashboard Shell ──────────────────────────────────────────────────────
function AdminDashboard({ onLogout }) {
  const [tab, setTab] = useState('overview');
  const [showAddDeal, setShowAddDeal] = useState(false);
  const [showAddArtist, setShowAddArtist] = useState(false);
  const [editArtist, setEditArtist] = useState(null);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'roster', label: 'Roster', icon: 'users' },
    { id: 'deals', label: 'Deals', icon: 'briefcase' },
    { id: 'financial', label: 'Financial', icon: 'dollar' },
    { id: 'messages', label: 'Messages', icon: 'msg' },
    { id: 'prospects', label: 'Prospects', icon: 'trending' },
    { id: 'applications', label: 'Applications', icon: 'file' },
    { id: 'public', label: 'Public Roster', icon: 'globe' },
    { id: 'ai', label: 'AI Tools', icon: 'zap' },
  ];

  function renderTab() {
    switch (tab) {
      case 'overview': return <AdminOverview onTab={setTab} />;
      case 'roster': return <AdminRoster onAddArtist={() => setShowAddArtist(true)} onEditArtist={setEditArtist} />;
      case 'deals': return <AdminDeals onAddDeal={() => setShowAddDeal(true)} />;
      case 'financial': return <AdminFinancial />;
      case 'messages': return <AdminMessages />;
      case 'prospects': return <AdminProspects />;
      case 'applications': return <AdminApplications />;
      case 'public': return <AdminPublicRoster />;
      case 'ai': return <AdminAISection />;
      default: return null;
    }
  }

  return (
    <WorkspaceShell tabs={tabs} tab={tab} onTab={setTab} onLogout={onLogout} name="Craig Jones" admin>
      {renderTab()}
      {showAddDeal && <AddDealModal onClose={() => setShowAddDeal(false)} />}
      {showAddArtist && <AddArtistModal onClose={() => setShowAddArtist(false)} />}
      {editArtist && <AddArtistModal artist={editArtist} onClose={() => setEditArtist(null)} />}
    </WorkspaceShell>
  );
}

// ── Loading Screen ─────────────────────────────────────────────────────────────
function LoadingScreen() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
      <SoundoVaultLogo size={40} />
      <div style={{ color: 'var(--text3)', fontSize: 14 }}>Loading…</div>
    </div>
  );
}

// ── Root App (auth-state router) ───────────────────────────────────────────────
function AppInner() {
  const { session, isAdmin, loading: adminLoading } = useAdmin();
  const { artist, isSigned, loading: artistLoading } = useArtist();
  const [screen, setScreen] = useState('splash'); // 'splash' | 'adminLogin' | 'artistLogin'

  const loading = adminLoading || (!!session && !isAdmin && artistLoading);

  async function logout() {
    await supabase.auth.signOut();
    setScreen('splash');
  }

  // ── Auth-state routing ──────────────────────────────────────────────────────
  if (loading) return <LoadingScreen />;

  // Logged in as admin → admin dashboard
  if (session && isAdmin) {
    return <AdminDashboard onLogout={logout} />;
  }

  // Logged in as artist, contract signed → portal
  if (session && !isAdmin && artist && isSigned) {
    return <ArtistPortal artist={artist} onLogout={logout} />;
  }

  // Logged in as artist but hasn't signed yet → pending signature screen
  if (session && !isAdmin && artist && !isSigned) {
    return <PendingSignature artist={artist} onLogout={logout} />;
  }

  // Logged in but no artist record found → not on the roster yet
  if (session && !isAdmin && !artist) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, flexDirection: 'column', gap: 24 }}>
        <SoundoVaultLogo size={48} />
        <div className="card" style={{ padding: 32, maxWidth: 420, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🎙️</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Not on the roster yet</h2>
          <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            You're signed in, but your account hasn't been added to SoundoVault yet. Contact your manager to get access.
          </p>
          <p style={{ color: 'var(--text3)', fontSize: 11, marginBottom: 20, fontFamily: 'monospace' }}>
            User: {session.user?.email}
          </p>
          <button onClick={logout} className="btn btn-ghost w-full">Sign Out</button>
        </div>
      </div>
    );
  }

  // ── Unauthenticated screens ─────────────────────────────────────────────────
  if (screen === 'adminLogin') {
    return <AdminLogin onBack={() => setScreen('splash')} />;
  }

  if (screen === 'artistLogin') {
    return <ArtistLogin onBack={() => setScreen('splash')} />;
  }

  // Default: splash
  return (
    <SplashPage
      onArtistLogin={() => setScreen('artistLogin')}
      onAdminLogin={() => setScreen('adminLogin')}
      onApply={() => setScreen('artistLogin')} // Apply → artist login (magic link flow)
    />
  );
}

export default function App() {
  return (
    <ToastProvider>
      <InjectCSS />
      <AppInner />
    </ToastProvider>
  );
}
