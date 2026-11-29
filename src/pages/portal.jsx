import React, { useState, useEffect, useCallback } from 'react';
import { Icon, Badge, StatCard, EmptyState, Field, Row, formatCurrency, formatDate, timeAgo, useToast } from '../components/shared.jsx';
import { AIManagerChat, AIContentGenerator, AICareerCoach, AIDealScout, generateWeeklyReport } from '../components/ai.jsx';
import { getDeals, getInvoices, getMessages, sendMessage, updateArtist, subscribeToMessages } from '../data/index.js';

// ── Shared data hook ───────────────────────────────────────────────────────────
function useArtistData(fetcher, artistId, deps = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: rows } = await fetcher(artistId);
    setData(rows ?? []);
    setLoading(false);
  }, [artistId, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}

// ── Overview ──────────────────────────────────────────────────────────────────
export function PortalOverview({ artist, onTab }) {
  const { data: deals } = useArtistData(getDeals, artist.id);
  const { data: invoices } = useArtistData(getInvoices, artist.id);

  const activeDeals = deals.filter(d => d.status === 'active');
  const pendingInvoices = invoices.filter(i => i.status === 'pending' || i.status === 'overdue');
  const totalEarnings = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + Number(i.amount || 0), 0);
  const color = 'var(--purple)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ background: `linear-gradient(135deg, var(--purple)22, var(--purple)08)`, border: `1px solid var(--purple)44`, borderRadius: 16, padding: 24 }}>
        <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Welcome back, {artist.name} 👋</div>
        <div style={{ color: 'var(--text2)', fontSize: 15 }}>
          {artist.genres?.join(', ')} • Signed {artist.signed_at ? formatDate(artist.signed_at) : ''}
        </div>
      </div>
      <div className="grid-2">
        <StatCard label="Monthly Listeners" value={(artist.monthly_listeners || 0).toLocaleString()} icon="music" color={color} />
        <StatCard label="Active Deals" value={activeDeals.length} icon="briefcase" color="var(--green)" />
        <StatCard label="Pending Invoices" value={pendingInvoices.length} icon="file" color="var(--gold)" />
        <StatCard label="Lifetime Earnings" value={formatCurrency(totalEarnings)} icon="dollar" color="var(--gold)" />
      </div>
      {pendingInvoices.length > 0 && (
        <div className="card">
          <div style={{ fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="file" size={16} color="var(--red2)" /> Pending Invoices
          </div>
          {pendingInvoices.map(inv => (
            <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 14 }}>{inv.title}</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: inv.status === 'overdue' ? 'var(--red2)' : 'var(--gold)' }}>{formatCurrency(inv.amount)}</span>
                <Badge color={inv.status === 'overdue' ? 'var(--red2)' : 'var(--gold)'}>{inv.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
      {deals.length > 0 && (
        <div className="card">
          <div style={{ fontWeight: 700, marginBottom: 12 }}>Recent Deals</div>
          {deals.slice(0, 3).map(d => (
            <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{d.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)' }}>{d.deal_type}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--gold)', fontWeight: 700 }}>{formatCurrency(d.total_value)}</div>
                <Badge color={{ active: 'var(--green)', pending: 'var(--gold)', closed: 'var(--text3)', negotiation: 'var(--blue)' }[d.status]}>{d.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Messaging ─────────────────────────────────────────────────────────────────
export function PortalMessaging({ artist }) {
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const toast = useToast();

  const loadMsgs = useCallback(async () => {
    const { data } = await getMessages(artist.id);
    setMsgs(data ?? []);
  }, [artist.id]);

  useEffect(() => { loadMsgs(); }, [loadMsgs]);

  // Real-time subscription
  useEffect(() => {
    const channel = subscribeToMessages(artist.id, () => loadMsgs());
    return () => channel.unsubscribe();
  }, [artist.id, loadMsgs]);

  async function send() {
    if (!input.trim()) return;
    const { error } = await sendMessage(artist.id, 'artist', input);
    if (error) { toast('Failed to send', 'error'); return; }
    setInput('');
    loadMsgs();
    toast('Message sent!', 'success');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 500 }}>
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 0' }}>
        {msgs.length === 0 && <EmptyState icon="msg" title="No messages yet" sub="Start a conversation with your manager" />}
        {msgs.map(m => (
          <div key={m.id} style={{
            background: m.sender === 'admin' ? 'var(--bg3)' : 'var(--purple)22',
            border: `1px solid ${m.sender === 'admin' ? 'var(--border)' : 'var(--purple)44'}`,
            borderRadius: 12, padding: '12px 16px',
            alignSelf: m.sender === 'admin' ? 'flex-start' : 'flex-end',
            maxWidth: '80%',
          }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4, fontWeight: 600 }}>
              {m.sender === 'admin' ? 'Manager' : artist.name} • {timeAgo(m.created_at)}
            </div>
            <div style={{ fontSize: 14 }}>{m.body}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" value={input} onChange={e => setInput(e.target.value)}
          placeholder="Message your manager..." onKeyDown={e => e.key === 'Enter' && send()} />
        <button onClick={send} className="btn btn-primary"><Icon name="send" size={14} /></button>
      </div>
    </div>
  );
}

// ── Analytics ─────────────────────────────────────────────────────────────────
export function PortalAnalytics({ artist }) {
  const { data: deals } = useArtistData(getDeals, artist.id);
  const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const baseListeners = artist.monthly_listeners || 50000;
  const listenerData = months.map((_, i) => Math.floor(baseListeners * (0.6 + i * 0.08)));
  const maxVal = Math.max(...listenerData);
  const totalDealValue = deals.reduce((s, d) => s + Number(d.total_value || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="grid-2">
        <StatCard label="Monthly Listeners" value={(artist.monthly_listeners || 0).toLocaleString()} icon="music" color="var(--purple)" />
        <StatCard label="Total Deals" value={deals.length} icon="briefcase" color="var(--blue)" />
        <StatCard label="Total Deal Value" value={formatCurrency(totalDealValue)} icon="dollar" color="var(--gold)" />
        <StatCard label="Status" value="Signed" icon="check" color="var(--green)" />
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 16 }}>Listener Trend (6 months)</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 140 }}>
          {listenerData.map((val, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 10, color: 'var(--text3)' }}>{Math.floor(val / 1000)}K</div>
              <div style={{ width: '100%', height: `${(val / maxVal) * 100}px`, background: 'linear-gradient(to top,var(--purple),var(--blue)88)', borderRadius: '4px 4px 0 0', minHeight: 4, transition: 'height .5s ease' }} />
              <div style={{ fontSize: 11, color: 'var(--text2)' }}>{months[i]}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 16 }}>Platform Distribution</div>
        {[
          { name: 'Spotify', pct: 48, color: '#1DB954' },
          { name: 'Apple Music', pct: 28, color: '#FA243C' },
          { name: 'YouTube', pct: 16, color: '#FF0000' },
          { name: 'Other', pct: 8, color: 'var(--text3)' },
        ].map(p => (
          <div key={p.name} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 13 }}>
              <span>{p.name}</span><span style={{ color: p.color, fontWeight: 600 }}>{p.pct}%</span>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${p.pct}%`, background: p.color }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Deals ─────────────────────────────────────────────────────────────────────
export function PortalDeals({ artist }) {
  const { data: deals, loading } = useArtistData(getDeals, artist.id);
  const statusColor = { active: 'var(--green)', pending: 'var(--gold)', closed: 'var(--text3)', negotiation: 'var(--blue)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="grid-2">
        <StatCard label="Total Deals" value={deals.length} icon="briefcase" color="var(--blue)" />
        <StatCard label="Total Value" value={formatCurrency(deals.reduce((s, d) => s + Number(d.total_value || 0), 0))} icon="dollar" color="var(--gold)" />
      </div>
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>
      ) : deals.length === 0 ? (
        <EmptyState icon="briefcase" title="No deals yet" sub="Your manager will add deals here" />
      ) : deals.map(d => (
        <div key={d.id} className="card card-hover">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{d.title}</div>
            <Badge color={statusColor[d.status] || 'var(--text3)'}>{d.status}</Badge>
          </div>
          <div style={{ display: 'flex', gap: 16, color: 'var(--text2)', fontSize: 13 }}>
            <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{formatCurrency(d.total_value)}</span>
            <span>{d.deal_type}</span>
            <span>{formatDate(d.created_at)}</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>
            Your share: {formatCurrency(d.artist_cut)} (80%)
          </div>
          {d.notes && <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text2)' }}>{d.notes}</div>}
        </div>
      ))}
    </div>
  );
}

// ── Invoices ──────────────────────────────────────────────────────────────────
export function PortalInvoices({ artist }) {
  const { data: invoices, loading } = useArtistData(getInvoices, artist.id);
  const statusColor = { paid: 'var(--green)', pending: 'var(--gold)', overdue: 'var(--red2)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>
      ) : invoices.length === 0 ? (
        <EmptyState icon="file" title="No invoices" sub="Invoices will appear here once your deals are finalized" />
      ) : invoices.map(inv => (
        <div key={inv.id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontWeight: 700 }}>{inv.title}</div>
            <Badge color={statusColor[inv.status] || 'var(--text3)'}>{inv.status}</Badge>
          </div>
          <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text2)' }}>
            <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{formatCurrency(inv.amount)}</span>
            <span>Your share: {formatCurrency(Number(inv.amount || 0) - Number(inv.craig_cut || 0))}</span>
            <span>Due: {formatDate(inv.due_date)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Contracts ─────────────────────────────────────────────────────────────────
export function PortalContracts({ artist }) {
  // The signed SoundoVault exclusive agreement is the main contract.
  // Artists can see their signed status and when they signed.
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card" style={{ borderLeft: '4px solid var(--green)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>SoundoVault Exclusive Agreement</div>
          <Badge color="var(--green)">Signed</Badge>
        </div>
        <div style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 12 }}>
          Exclusive management agreement with SoundoVault. Craig Jones (Founder) receives
          20% of all proceeds, revenue, and future deals/partnerships while under contract.
        </div>
        <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text3)' }}>
          {artist.signed_at && <span>Signed: {formatDate(artist.signed_at)}</span>}
          <span style={{ color: 'var(--green)', fontWeight: 600 }}>Active</span>
        </div>
      </div>
      <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: 16, fontSize: 13, color: 'var(--text2)' }}>
        <Icon name="info" size={14} style={{ marginRight: 6 }} />
        Questions about your contract? Message your manager in the Messages tab.
      </div>
    </div>
  );
}

// ── Socials ───────────────────────────────────────────────────────────────────
export function PortalSocials({ artist, onUpdate }) {
  const [socials, setSocials] = useState(artist.social_links ?? {});
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function save() {
    setSaving(true);
    const { error } = await updateArtist(artist.id, { social_links: socials });
    if (error) { toast('Failed to save: ' + error.message, 'error'); setSaving(false); return; }
    onUpdate({ ...artist, social_links: socials });
    toast('Social links saved!', 'success');
    setSaving(false);
  }

  const platforms = [
    { key: 'instagram', label: 'Instagram', icon: 'instagram', placeholder: '@handle or URL' },
    { key: 'tiktok', label: 'TikTok', icon: 'tiktok', placeholder: '@handle or URL' },
    { key: 'spotify', label: 'Spotify', icon: 'spotify', placeholder: 'Artist name or URL' },
    { key: 'youtube', label: 'YouTube', icon: 'youtube', placeholder: 'Channel name or URL' },
    { key: 'apple_music', label: 'Apple Music', icon: 'music', placeholder: 'Artist URL' },
    { key: 'twitter', label: 'Twitter / X', icon: 'globe', placeholder: '@handle' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        {platforms.map(p => (
          <Field key={p.key} label={p.label}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Icon name={p.icon} size={18} color="var(--text2)" />
              <input className="input" value={socials[p.key] || ''} placeholder={p.placeholder}
                onChange={e => setSocials(s => ({ ...s, [p.key]: e.target.value }))} />
            </div>
          </Field>
        ))}
      </div>
      <button onClick={save} className="btn btn-primary w-full" disabled={saving}>
        <Icon name="check" size={14} /> {saving ? 'Saving…' : 'Save Social Links'}
      </button>
    </div>
  );
}

// ── AI Tab ─────────────────────────────────────────────────────────────────────
export function PortalAI({ artist }) {
  const [tab, setTab] = useState('chat');
  const tabs = [
    { id: 'chat', label: 'AI Manager', icon: 'msg' },
    { id: 'content', label: 'Content Gen', icon: 'edit' },
    { id: 'coach', label: 'Career Coach', icon: 'award' },
    { id: 'deals', label: 'Deal Scout', icon: 'target' },
  ];
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`tab ${tab === t.id ? 'active' : ''}`}>
            <Icon name={t.icon} size={13} /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'chat' && <AIManagerChat artist={artist} />}
      {tab === 'content' && <AIContentGenerator artist={artist} />}
      {tab === 'coach' && <AICareerCoach artist={artist} />}
      {tab === 'deals' && <AIDealScout artist={artist} />}
    </div>
  );
}

// ── Referrals ─────────────────────────────────────────────────────────────────
export function PortalReferrals({ artist }) {
  const code = `SV-${(artist.id ?? '').slice(0, 8).toUpperCase()}-2026`;
  const [copied, setCopied] = useState(false);
  function copy() { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ background: 'linear-gradient(135deg,var(--gold)22,var(--gold)08)', border: '1px solid var(--gold)44' }}>
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Refer an Artist 🎵</div>
        <div style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 16 }}>
          Earn rewards for every artist you refer who signs with SoundoVault
        </div>
        <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'monospace', fontSize: 16, letterSpacing: '.1em', color: 'var(--gold)', fontWeight: 700 }}>{code}</span>
          <button onClick={copy} className="btn btn-ghost btn-sm">{copied ? 'Copied!' : <><Icon name="copy" size={12} /> Copy</>}</button>
        </div>
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 12 }}>How It Works</div>
        {[
          { step: '1', text: 'Share your referral code with fellow artists' },
          { step: '2', text: 'They sign up through VNC Radio and mention your code' },
          { step: '3', text: 'They sign the SoundoVault agreement' },
          { step: '4', text: 'You receive a referral reward in your next invoice' },
        ].map(s => (
          <div key={s.step} style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'flex-start' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--gold)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{s.step}</div>
            <div style={{ fontSize: 14, color: 'var(--text2)', paddingTop: 4 }}>{s.text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Weekly Report ──────────────────────────────────────────────────────────────
export function PortalWeeklyReport({ artist, onUpdate }) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const toast = useToast();

  async function generate() {
    setLoading(true);
    try {
      const text = await generateWeeklyReport(artist);
      setReport(text);
      // Persist report text to artist record
      await updateArtist(artist.id, { weekly_report: text, report_date: new Date().toISOString() });
      onUpdate({ ...artist, weekly_report: text, report_date: new Date().toISOString() });
      toast('Report generated!', 'success');
    } catch (e) {
      toast('Error: ' + e.message, 'error');
    }
    setLoading(false);
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 18 }}>Weekly Performance Report</div>
          {artist.report_date && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>Last generated: {timeAgo(artist.report_date)}</div>}
        </div>
        <button onClick={generate} className="btn btn-primary" disabled={loading}>
          {loading ? 'Generating…' : <><Icon name="zap" size={14} /> Generate</>}
        </button>
      </div>
      {(report || artist.weekly_report) ? (
        <div className="ai-msg" style={{ lineHeight: 1.8 }}>{report ?? artist.weekly_report}</div>
      ) : (
        <EmptyState icon="report" title="No report yet" sub="Click Generate to create your weekly performance report using AI" />
      )}
    </div>
  );
}

// ── Notifications ─────────────────────────────────────────────────────────────
// Notifications in the new Supabase model come from messages; this shows recent admin messages
export function PortalNotifications({ artist }) {
  const { data: msgs, reload } = useArtistData(getMessages, artist.id);

  const unreadAdminMsgs = msgs.filter(m => m.sender === 'admin');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {unreadAdminMsgs.length === 0 ? (
        <EmptyState icon="bell" title="All caught up!" sub="Admin messages will appear here" />
      ) : unreadAdminMsgs.map(m => (
        <div key={m.id} className="card">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--purple)22', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon name="msg" size={16} color="var(--purple)" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600, marginBottom: 4 }}>
                Manager • {timeAgo(m.created_at)}
              </div>
              <div style={{ fontSize: 14 }}>{m.body}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Profile ───────────────────────────────────────────────────────────────────
export function PortalProfile({ artist, onUpdate }) {
  const [form, setForm] = useState({
    name: artist.name ?? '',
    genres: artist.genres?.join(', ') ?? '',
    bio: artist.bio ?? '',
    monthly_listeners: artist.monthly_listeners ?? '',
  });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function save() {
    setSaving(true);
    const payload = {
      name: form.name,
      genres: form.genres ? form.genres.split(',').map(g => g.trim()) : [],
      bio: form.bio,
      monthly_listeners: Number(form.monthly_listeners) || 0,
    };
    const { error } = await updateArtist(artist.id, payload);
    if (error) { toast('Error: ' + error.message, 'error'); setSaving(false); return; }
    onUpdate({ ...artist, ...payload });
    toast('Profile updated!', 'success');
    setSaving(false);
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 24, padding: 20, background: 'var(--bg3)', borderRadius: 12, border: '1px solid var(--border)' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg,var(--purple),var(--blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
          {artist.name?.[0]}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 20 }}>{artist.name}</div>
          <div style={{ color: 'var(--text2)', fontSize: 14 }}>{artist.email}</div>
          {artist.signed_at && <div style={{ fontSize: 12, color: 'var(--green)', marginTop: 2 }}>✓ Signed {formatDate(artist.signed_at)}</div>}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        <Field label="Artist Name">
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
        </Field>
        <Field label="Genres (comma-separated)">
          <input className="input" value={form.genres} onChange={e => setForm(f => ({ ...f, genres: e.target.value }))} placeholder="Hip-Hop, R&B" />
        </Field>
        <Field label="Monthly Listeners">
          <input className="input" type="number" value={form.monthly_listeners} onChange={e => setForm(f => ({ ...f, monthly_listeners: e.target.value }))} placeholder="50000" />
        </Field>
        <Field label="Bio">
          <textarea className="input" rows={4} value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} style={{ resize: 'vertical' }} />
        </Field>
      </div>
      <button onClick={save} className="btn btn-primary w-full" disabled={saving}>
        <Icon name="check" size={14} /> {saving ? 'Saving…' : 'Save Changes'}
      </button>
    </div>
  );
}
