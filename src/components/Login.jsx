import React, { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { SoundoVaultLogo, Icon, Field, useToast } from './shared.jsx'

// ── Admin Login (email + password via Supabase Auth) ──────────────────────────
export function AdminLogin({ onBack }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const toast = useToast()

  async function login() {
    setLoading(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) {
      setError(err.message)
    } else {
      toast('Welcome back, Craig!', 'success')
      // App.jsx auth state listener will detect session and route to admin
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(123,32,249,0.14) 0%, transparent 70%)' }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <SoundoVaultLogo size={44} />
          <div style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(123,32,249,.15)', border: '1px solid rgba(123,32,249,.4)', borderRadius: 20, padding: '4px 14px', fontSize: 12, color: '#A855F7', fontWeight: 600 }}>
            <Icon name="shield" size={12} /> ADMIN ACCESS
          </div>
        </div>
        <div className="card" style={{ padding: 32, borderColor: 'rgba(123,32,249,.3)' }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Admin Login</h2>
          {error && (
            <div style={{ background: 'var(--red)22', border: '1px solid var(--red)44', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: 'var(--red2)', marginBottom: 16 }}>{error}</div>
          )}
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="craig@soundovault.com" onKeyDown={e => e.key === 'Enter' && login()} />
          </Field>
          <Field label="Password" style={{ marginTop: 12 }}>
            <div style={{ position: 'relative' }}>
              <input className="input" type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" onKeyDown={e => e.key === 'Enter' && login()} style={{ paddingRight: 44 }} />
              <button onClick={() => setShow(s => !s)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>
                <Icon name={show ? 'eye_off' : 'eye'} size={16} />
              </button>
            </div>
          </Field>
          <button onClick={login} disabled={loading} className="btn btn-primary w-full" style={{ marginTop: 20, padding: '12px 0', fontSize: 15, background: 'linear-gradient(135deg,#7B20F9,#165DFF)' }}>
            {loading ? 'Authenticating...' : 'Secure Login'}
          </button>
        </div>
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button onClick={onBack} className="btn btn-ghost btn-sm">
            <Icon name="chevron_right" size={12} style={{ transform: 'rotate(180deg)' }} /> Back to Home
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Artist Login (password or magic link via Supabase Auth) ──────────────────
export function ArtistLogin({ onBack }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [mode, setMode] = useState('password') // 'password' | 'magic'
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const toast = useToast()

  async function loginWithPassword() {
    if (!email || !password) return setError('Enter your email and password')
    setLoading(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) {
      setError(err.message)
    }
    // success → App.jsx auth listener routes to portal
    setLoading(false)
  }

  async function sendMagicLink() {
    setLoading(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false }, // only signed artists have auth accounts
    })
    if (err) {
      setError(err.message)
    } else {
      setSent(true)
      toast('Magic link sent! Check your email.', 'success')
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(22,93,255,0.1) 0%, transparent 70%)' }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <SoundoVaultLogo size={48} />
        </div>
        <div className="card" style={{ padding: 32 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Artist Portal</h2>
          <p style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 20 }}>
            {mode === 'password'
              ? 'Sign in with your VNC Radio credentials.'
              : sent ? 'Check your inbox for a sign-in link.' : 'Enter your email to receive a sign-in link.'}
          </p>

          {/* Mode toggle */}
          {!sent && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 20, background: 'var(--bg3)', borderRadius: 10, padding: 4 }}>
              {[{ id: 'password', label: '🔑 Password' }, { id: 'magic', label: '✉️ Magic Link' }].map(m => (
                <button key={m.id} onClick={() => { setMode(m.id); setError('') }} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, background: mode === m.id ? 'var(--bg2)' : 'transparent', color: mode === m.id ? 'var(--text1)' : 'var(--text3)', transition: 'all .15s' }}>
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div style={{ background: 'var(--red)22', border: '1px solid var(--red)44', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: 'var(--red2)', marginBottom: 16 }}>{error}</div>
          )}

          {/* Password login */}
          {mode === 'password' && (
            <>
              <Field label="Email">
                <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" onKeyDown={e => e.key === 'Enter' && loginWithPassword()} />
              </Field>
              <Field label="Password" style={{ marginTop: 12 }}>
                <div style={{ position: 'relative' }}>
                  <input className="input" type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" onKeyDown={e => e.key === 'Enter' && loginWithPassword()} style={{ paddingRight: 44 }} />
                  <button onClick={() => setShowPass(s => !s)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>
                    <Icon name={showPass ? 'eye_off' : 'eye'} size={16} />
                  </button>
                </div>
              </Field>
              <button onClick={loginWithPassword} disabled={loading || !email || !password} className="btn btn-primary w-full" style={{ marginTop: 20, padding: '12px 0', fontSize: 15 }}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </>
          )}

          {/* Magic link */}
          {mode === 'magic' && !sent && (
            <>
              <Field label="Email">
                <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" onKeyDown={e => e.key === 'Enter' && sendMagicLink()} />
              </Field>
              <button onClick={sendMagicLink} disabled={loading || !email} className="btn btn-primary w-full" style={{ marginTop: 20, padding: '12px 0', fontSize: 15 }}>
                {loading ? 'Sending...' : 'Send Sign-In Link'}
              </button>
            </>
          )}
          {mode === 'magic' && sent && (
            <div style={{ textAlign: 'center', padding: 16, background: 'var(--green)11', border: '1px solid var(--green)33', borderRadius: 8 }}>
              <Icon name="mail" size={32} style={{ color: 'var(--green)', marginBottom: 8 }} />
              <p style={{ fontSize: 14, color: 'var(--text2)' }}>
                Link sent to <strong>{email}</strong>.<br />
                Click the link in your email to sign in.
              </p>
              <button onClick={() => setSent(false)} className="btn btn-ghost btn-sm" style={{ marginTop: 12 }}>
                Use a different email
              </button>
            </div>
          )}
        </div>
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button onClick={onBack} className="btn btn-ghost btn-sm">
            <Icon name="chevron_right" size={12} style={{ transform: 'rotate(180deg)' }} /> Back to Home
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Pending Signature Screen ──────────────────────────────────────────────────
// Shown when artist is logged in but hasn't signed the contract yet
export function PendingSignature({ artist, onLogout }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 440, textAlign: 'center' }}>
        <SoundoVaultLogo size={48} style={{ marginBottom: 24 }} />
        <div className="card" style={{ padding: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✍️</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Contract Pending</h2>
          <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            Hi <strong>{artist?.name}</strong>! Your contract is pending signature.
            Check your email for a signing link from SoundoVault.
            Once signed, you'll have full access to your artist portal.
          </p>
          <p style={{ color: 'var(--text3)', fontSize: 12, marginBottom: 20 }}>
            Questions? Contact your SoundoVault manager.
          </p>
          <button onClick={onLogout} className="btn btn-ghost w-full">Sign Out</button>
        </div>
      </div>
    </div>
  )
}
