import React, { useState, useEffect, useCallback } from 'react';
import { Icon, Badge, StatCard, EmptyState, Field, Row, formatCurrency, formatDate, timeAgo, useToast, Modal, SearchBar } from '../components/shared.jsx';
import { AdminAITools } from '../components/ai.jsx';
import {
  getArtists, getRoster, getProspects, getDeals, getInvoices, getMessages,
  addDeal, addArtist, updateArtist, updateArtistStatus,
  sendMessage, subscribeToProspects, getAdminStats,
} from '../data/index.js';

// ── Shared data hook ───────────────────────────────────────────────────────────
function useSupabaseData(fetcher, deps = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: rows, error: err } = await fetcher();
    if (!err) setData(rows ?? []);
    else setError(err.message);
    setLoading(false);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

// ── Overview ──────────────────────────────────────────────────────────────────
export function AdminOverview({ onTab }) {
  const [stats, setStats] = useState(null);
  const { data: artists, loading: aLoading } = useSupabaseData(getRoster);
  const { data: deals } = useSupabaseData(getDeals);

  useEffect(() => {
    getAdminStats().then(setStats).catch(() => {});
  }, []);

  const totalRevenue = stats?.totalCollected ?? 0;
  const activeDeals = deals.filter(d => d.status === 'active').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="grid-4">
        <StatCard label="Total Artists" value={stats?.totalArtists ?? '—'} icon="users" color="var(--blue)" />
        <StatCard label="Prospects" value={stats?.prospects ?? '—'} icon="trending" color="var(--gold)" />
        <StatCard label="Signed" value={stats?.signedArtists ?? '—'} icon="check" color="var(--green)" />
        <StatCard label="Total Deal Value" value={stats ? formatCurrency(stats.totalDealValue) : '—'} icon="dollar" color="var(--purple)" />
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Signed Roster</span>
          <Badge color="var(--green)">{artists.length} Signed</Badge>
        </div>
        {aLoading ? (
          <div style={{ color: 'var(--text3)', fontSize: 14, padding: 16, textAlign: 'center' }}>Loading…</div>
        ) : artists.length === 0 ? (
          <EmptyState icon="users" title="No signed artists yet" sub="Prospects who sign contracts will appear here" />
        ) : artists.map(a => (
          <div key={a.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,var(--purple),var(--blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
              {a.name?.[0]}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{a.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                {a.genres?.join(', ') || 'No genre'} • {(a.monthly_listeners || 0).toLocaleString()} monthly listeners
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <Badge color="var(--green)">Signed</Badge>
              {a.signed_at && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>since {formatDate(a.signed_at)}</div>}
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 16 }}>Recent Deals</div>
        {deals.slice(0, 5).map(d => (
          <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{d.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                {d.artists?.name ?? 'Unknown Artist'} • {d.deal_type}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 700, color: 'var(--gold)' }}>{formatCurrency(d.total_value)}</div>
              <Badge color={{ active: 'var(--green)', pending: 'var(--gold)', closed: 'var(--text3)', negotiation: 'var(--blue)' }[d.status]}>{d.status}</Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Roster ─────────────────────────────────────────────────────────────────────
export function AdminRoster({ onAddArtist, onEditArtist }) {
  const [search, setSearch] = useState('');
  const { data: artists, loading, reload } = useSupabaseData(getArtists);

  const filtered = artists.filter(a =>
    a.name?.toLowerCase().includes(search.toLowerCase()) ||
    a.genres?.join(' ').toLowerCase().includes(search.toLowerCase())
  );

  async function handleStatusChange(artist, status) {
    await updateArtistStatus(artist.id, status);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center' }}>
        <div style={{ flex: 1 }}><SearchBar value={search} onChange={setSearch} placeholder="Search artists..." /></div>
        <button onClick={onAddArtist} className="btn btn-primary"><Icon name="plus" size={14} /> Add Artist</button>
      </div>
      {loading ? (
        <div style={{ color: 'var(--text3)', textAlign: 'center', padding: 32 }}>Loading…</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon="users" title="No artists yet" sub="Artists who sign up through VNC Radio will appear here as prospects" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(a => (
            <div key={a.id} className="card card-hover" style={{ borderLeft: `4px solid ${a.status === 'signed' ? 'var(--green)' : 'var(--gold)'}` }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg,var(--purple),var(--blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, color: '#fff', flexShrink: 0 }}>{a.name?.[0]}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 17 }}>{a.name}</div>
                      <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                        {a.genres?.join(', ') || 'No genre'} • {a.email}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Badge color={a.status === 'signed' ? 'var(--green)' : a.status === 'prospect' ? 'var(--gold)' : 'var(--text3)'}>
                        {a.status}
                      </Badge>
                      <button onClick={() => onEditArtist(a)} className="btn btn-ghost btn-sm"><Icon name="edit" size={12} /></button>
                    </div>
                  </div>
                  <div className="grid-3" style={{ gap: 8 }}>
                    <div style={{ background: 'var(--bg3)', padding: '6px 10px', borderRadius: 6 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>LISTENERS</div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{(a.monthly_listeners || 0).toLocaleString()}</div>
                    </div>
                    <div style={{ background: 'var(--bg3)', padding: '6px 10px', borderRadius: 6 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>SOURCE</div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{a.source ?? '—'}</div>
                    </div>
                    <div style={{ background: 'var(--bg3)', padding: '6px 10px', borderRadius: 6 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>JOINED</div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{formatDate(a.created_at)}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Deals ─────────────────────────────────────────────────────────────────────
export function AdminDeals({ onAddDeal }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const { data: deals, loading } = useSupabaseData(getDeals);

  const statusColor = { active: 'var(--green)', pending: 'var(--gold)', closed: 'var(--text3)', negotiation: 'var(--blue)' };
  const filtered = deals.filter(d => {
    const matchSearch = d.title?.toLowerCase().includes(search.toLowerCase()) ||
      d.artists?.name?.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'All' || d.status === filter.toLowerCase();
    return matchSearch && matchFilter;
  });

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 200 }}><SearchBar value={search} onChange={setSearch} placeholder="Search deals..." /></div>
        {['All', 'Active', 'Pending', 'Negotiation', 'Closed'].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`tab ${filter === s ? 'active' : ''}`}>{s}</button>
        ))}
        <button onClick={onAddDeal} className="btn btn-primary btn-sm"><Icon name="plus" size={12} /> Add Deal</button>
      </div>
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon="briefcase" title="No deals yet" sub="Add your first deal to get started" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(d => (
            <div key={d.id} className="card card-hover">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{d.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 2 }}>
                    <span style={{ fontWeight: 600 }}>{d.artists?.name ?? 'Unknown'}</span> • {d.deal_type} • {formatDate(d.created_at)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--gold)' }}>{formatCurrency(d.total_value)}</div>
                  <Badge color={statusColor[d.status]}>{d.status}</Badge>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text3)' }}>
                <span>Craig: {formatCurrency(d.craig_cut)}</span>
                <span>Artist: {formatCurrency(d.artist_cut)}</span>
              </div>
              {d.notes && <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 6 }}>{d.notes}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Prospects ─────────────────────────────────────────────────────────────────
export function AdminProspects() {
  const { data: prospects, loading, reload } = useSupabaseData(getProspects);
  const toast = useToast();
  const [notifBanner, setNotifBanner] = useState(null);

  // Real-time subscription: notify when new prospect arrives
  useEffect(() => {
    const channel = subscribeToProspects((payload) => {
      const artist = payload.new;
      setNotifBanner(`New prospect: ${artist.name} from VNC Radio`);
      reload();
      setTimeout(() => setNotifBanner(null), 6000);
    });
    return () => channel.unsubscribe();
  }, [reload]);

  async function handleStatusChange(id, status) {
    const { error } = await updateArtistStatus(id, status);
    if (error) { toast('Failed to update status', 'error'); return; }
    toast('Status updated', 'success');
    reload();
  }

  const statusColor = {
    prospect: 'var(--gold)',
    contacted: 'var(--blue)',
    signed: 'var(--green)',
    inactive: 'var(--text3)',
  };

  return (
    <div>
      {notifBanner && (
        <div style={{ marginBottom: 16, padding: '10px 16px', background: 'var(--blue)22', border: '1px solid var(--blue)44', borderRadius: 8, fontSize: 14, color: 'var(--blue)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="bell" size={14} /> {notifBanner}
        </div>
      )}
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>
      ) : prospects.length === 0 ? (
        <EmptyState icon="trending" title="No prospects yet" sub="Artists who sign up on VNC Radio will appear here automatically" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {prospects.map(p => (
            <div key={p.id} className="card card-hover">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{p.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                    {p.genres?.join(', ') || 'No genre'} • {(p.monthly_listeners || 0).toLocaleString()} listeners
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{p.email}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <Badge color={statusColor[p.status] || 'var(--text3)'}>{p.status}</Badge>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>via {p.source}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {['contacted', 'signed', 'inactive'].map(s => (
                  <button key={s} onClick={() => handleStatusChange(p.id, s)}
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: 11, textTransform: 'capitalize' }}>
                    Mark {s}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Applications ──────────────────────────────────────────────────────────────
// Applications are now prospects from VNC Radio — this section is a redirect notice
export function AdminApplications() {
  return (
    <div>
      <div style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, textAlign: 'center' }}>
        <Icon name="info" size={24} style={{ color: 'var(--blue)', marginBottom: 12 }} />
        <div style={{ fontWeight: 700, marginBottom: 8 }}>Applications via VNC Radio</div>
        <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6 }}>
          New artist applications now flow automatically through VNC Radio.
          When an artist signs up on VNC Radio, they appear in the <strong>Prospects</strong> tab.
          Once Craig sends a contract and the artist signs, they move to the Roster.
        </p>
      </div>
    </div>
  );
}

// ── Financial ─────────────────────────────────────────────────────────────────
export function AdminFinancial() {
  const { data: invoices, loading } = useSupabaseData(getInvoices);
  const { data: artists } = useSupabaseData(getArtists);

  const paid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + Number(i.amount || 0), 0);
  const pending = invoices.filter(i => i.status === 'pending').reduce((s, i) => s + Number(i.amount || 0), 0);
  const overdue = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + Number(i.amount || 0), 0);
  const craigTotal = invoices.reduce((s, i) => s + Number(i.craig_cut || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="grid-4">
        <StatCard label="Collected" value={formatCurrency(paid)} icon="dollar" color="var(--green)" />
        <StatCard label="Pending" value={formatCurrency(pending)} icon="clock" color="var(--gold)" />
        <StatCard label="Overdue" value={formatCurrency(overdue)} icon="info" color="var(--red2)" />
        <StatCard label="Craig's Cut (Total)" value={formatCurrency(craigTotal)} icon="shield" color="var(--purple)" />
      </div>
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 16 }}>All Invoices</div>
        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 16 }}>Loading…</div>
        ) : invoices.length === 0 ? (
          <EmptyState icon="file" title="No invoices yet" sub="Invoices will appear here once deals are finalized" />
        ) : invoices.map(inv => (
          <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{inv.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                {inv.artists?.name ?? 'Unknown'} • Due: {formatDate(inv.due_date)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                Craig: {formatCurrency(inv.craig_cut)} (20%)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ fontWeight: 700, color: 'var(--gold)' }}>{formatCurrency(inv.amount)}</span>
              <Badge color={{ paid: 'var(--green)', pending: 'var(--gold)', overdue: 'var(--red2)' }[inv.status]}>{inv.status}</Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Messages ──────────────────────────────────────────────────────────────────
export function AdminMessages() {
  const { data: artists, loading: aLoading } = useSupabaseData(getRoster);
  const [selected, setSelected] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const toast = useToast();

  // Auto-select first artist
  useEffect(() => {
    if (artists.length > 0 && !selected) setSelected(artists[0].id);
  }, [artists]);

  // Load messages when selected changes
  useEffect(() => {
    if (!selected) return;
    getMessages(selected).then(({ data }) => setMsgs(data ?? []));
  }, [selected]);

  const artist = artists.find(a => a.id === selected);

  async function send() {
    if (!input.trim() || !selected) return;
    const { error } = await sendMessage(selected, 'admin', input);
    if (error) { toast('Failed to send', 'error'); return; }
    setInput('');
    // Reload messages
    const { data } = await getMessages(selected);
    setMsgs(data ?? []);
    toast('Message sent!', 'success');
  }

  if (aLoading) return <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>;

  if (artists.length === 0) {
    return <EmptyState icon="msg" title="No signed artists yet" sub="Artists will appear here once they sign the contract" />;
  }

  return (
    <div style={{ display: 'flex', gap: 16, height: 520 }}>
      <div style={{ width: 180, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
        {artists.map(a => (
          <button key={a.id} onClick={() => setSelected(a.id)}
            className={`nav-link ${selected === a.id ? 'active' : ''}`}
            style={{ justifyContent: 'flex-start' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,var(--purple),var(--blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0 }}>{a.name?.[0]}</div>
            <span style={{ fontSize: 13 }}>{a.name}</span>
          </button>
        ))}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg2)', borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>{artist?.name ?? '…'}</div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {msgs.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text3)', fontSize: 13, margin: 'auto' }}>No messages yet. Start the conversation!</div>
          )}
          {msgs.map(m => (
            <div key={m.id} style={{
              background: m.sender === 'admin' ? 'var(--purple)22' : 'var(--bg3)',
              border: `1px solid ${m.sender === 'admin' ? 'var(--purple)44' : 'var(--border)'}`,
              borderRadius: 10, padding: '10px 14px',
              alignSelf: m.sender === 'admin' ? 'flex-end' : 'flex-start',
              maxWidth: '75%',
            }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4, fontWeight: 600 }}>
                {m.sender === 'admin' ? 'You' : artist?.name} • {timeAgo(m.created_at)}
              </div>
              <div style={{ fontSize: 14 }}>{m.body}</div>
            </div>
          ))}
        </div>
        <div style={{ padding: 12, borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
          <input className="input" value={input} onChange={e => setInput(e.target.value)}
            placeholder={`Message ${artist?.name ?? ''}…`} onKeyDown={e => e.key === 'Enter' && send()} />
          <button onClick={send} className="btn btn-primary"><Icon name="send" size={14} /></button>
        </div>
      </div>
    </div>
  );
}

// ── Public Roster ─────────────────────────────────────────────────────────────
export function AdminPublicRoster() {
  const { data: artists, loading } = useSupabaseData(getRoster);

  return (
    <div>
      <div style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 12, padding: 16, marginBottom: 20, fontSize: 14, color: 'var(--text2)' }}>
        <Icon name="info" size={14} style={{ marginRight: 6 }} /> This is how your public roster appears to potential clients and partners.
      </div>
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 32 }}>Loading…</div>
      ) : artists.length === 0 ? (
        <EmptyState icon="globe" title="No public artists" sub="Signed artists will appear here" />
      ) : (
        <div className="grid-2">
          {artists.map(a => (
            <div key={a.id} className="card card-hover" style={{ borderTop: '3px solid var(--purple)' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg,var(--purple),var(--blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, color: '#fff' }}>{a.name?.[0]}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{a.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)' }}>{a.genres?.join(', ')}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, textAlign: 'center', padding: '8px 0', background: 'var(--bg3)', borderRadius: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{((a.monthly_listeners ?? 0) / 1000).toFixed(0)}K</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>LISTENERS</div>
                </div>
                <div style={{ flex: 1, textAlign: 'center', padding: '8px 0', background: 'var(--bg3)', borderRadius: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--green)' }}>Active</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>STATUS</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── AI Section ─────────────────────────────────────────────────────────────────
export function AdminAISection() {
  const { data: artists } = useSupabaseData(getArtists);

  return (
    <div>
      <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg3)', borderRadius: 12, border: '1px solid var(--border)' }}>
        <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="zap" size={16} color="var(--gold)" /> Admin AI Suite
        </div>
        <div style={{ fontSize: 14, color: 'var(--text2)' }}>Powered by Claude AI — prospect scoring, roster intelligence, and strategic direction</div>
      </div>
      <AdminAITools artists={artists} />
    </div>
  );
}

// ── Modals ─────────────────────────────────────────────────────────────────────
export function AddDealModal({ onClose }) {
  const { data: artists } = useSupabaseData(getRoster);
  const [form, setForm] = useState({
    artist_id: '',
    title: '',
    total_value: '',
    deal_type: 'Brand Deal',
    status: 'pending',
    notes: '',
  });
  const toast = useToast();

  useEffect(() => {
    if (artists.length > 0 && !form.artist_id) {
      setForm(f => ({ ...f, artist_id: artists[0].id }));
    }
  }, [artists]);

  async function submit() {
    if (!form.title || !form.total_value) { toast('Fill in required fields', 'error'); return; }
    if (!form.artist_id) { toast('Select an artist', 'error'); return; }
    const { error } = await addDeal({
      ...form,
      total_value: Number(form.total_value),
    });
    if (error) { toast('Failed to add deal: ' + error.message, 'error'); return; }
    toast('Deal added!', 'success');
    onClose();
  }

  return (
    <Modal title="Add Deal" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="Artist">
          <select className="input" value={form.artist_id} onChange={e => setForm(f => ({ ...f, artist_id: e.target.value }))}>
            {artists.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Deal Title *">
          <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Brand Partnership – Nike" />
        </Field>
        <Row gap={12}>
          <Field label="Total Value ($) *" style={{ flex: 1 }}>
            <input className="input" type="number" value={form.total_value} onChange={e => setForm(f => ({ ...f, total_value: e.target.value }))} placeholder="25000" />
          </Field>
          <Field label="Type" style={{ flex: 1 }}>
            <select className="input" value={form.deal_type} onChange={e => setForm(f => ({ ...f, deal_type: e.target.value }))}>
              {['Brand Deal', 'Booking', 'Sync', 'Distribution', 'Sponsorship'].map(t => <option key={t}>{t}</option>)}
            </select>
          </Field>
        </Row>
        <Field label="Status">
          <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
            {['pending', 'active', 'negotiation', 'closed'].map(s => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Notes">
          <textarea className="input" rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={{ resize: 'vertical' }} />
        </Field>
        <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: 'var(--text2)' }}>
          Craig's 20% cut is calculated automatically by the database.
        </div>
        <Row gap={10} style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={submit} className="btn btn-primary"><Icon name="plus" size={14} /> Add Deal</button>
        </Row>
      </div>
    </Modal>
  );
}

export function AddArtistModal({ artist = null, onClose }) {
  const [form, setForm] = useState(artist ? {
    name: artist.name ?? '',
    email: artist.email ?? '',
    genres: artist.genres?.join(', ') ?? '',
    status: artist.status ?? 'prospect',
    monthly_listeners: artist.monthly_listeners ?? '',
  } : {
    name: '', email: '', genres: '', status: 'prospect', monthly_listeners: '',
  });
  const toast = useToast();

  async function submit() {
    if (!form.name || !form.email) { toast('Name and email are required', 'error'); return; }
    const payload = {
      ...form,
      genres: form.genres ? form.genres.split(',').map(g => g.trim()) : [],
      monthly_listeners: Number(form.monthly_listeners) || 0,
      source: 'manual',
    };
    let error;
    if (artist) {
      ({ error } = await updateArtist(artist.id, payload));
    } else {
      ({ error } = await addArtist(payload));
    }
    if (error) { toast('Error: ' + error.message, 'error'); return; }
    toast(artist ? 'Artist updated!' : 'Artist added!', 'success');
    onClose();
  }

  return (
    <Modal title={artist ? "Edit Artist" : "Add Artist"} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="Artist Name *">
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="NOVA" />
        </Field>
        <Field label="Email *">
          <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="artist@email.com" />
        </Field>
        <Row gap={12}>
          <Field label="Genres (comma-separated)" style={{ flex: 2 }}>
            <input className="input" value={form.genres} onChange={e => setForm(f => ({ ...f, genres: e.target.value }))} placeholder="Hip-Hop, R&B" />
          </Field>
          <Field label="Status" style={{ flex: 1 }}>
            <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
              {['prospect', 'contacted', 'signed', 'inactive'].map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </Row>
        <Field label="Monthly Listeners">
          <input className="input" type="number" value={form.monthly_listeners} onChange={e => setForm(f => ({ ...f, monthly_listeners: e.target.value }))} placeholder="50000" />
        </Field>
        <Row gap={10} style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={submit} className="btn btn-primary">
            <Icon name={artist ? "check" : "plus"} size={14} /> {artist ? "Save Changes" : "Add Artist"}
          </button>
        </Row>
      </div>
    </Modal>
  );
}
