import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function LoginPage() {
  const { navigate, loginUser, showToast } = useApp();
  const [identifier, setIdentifier] = useState('jail');
  const [password, setPassword] = useState('');

  return (
    <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexWrap: 'wrap', background: '#0B0A12' }}>
      <aside
        className="auth-aside"
        style={{
          flex: '1 1 520px',
          minHeight: '100vh',
          position: 'relative',
          overflow: 'hidden',
          background:
            'radial-gradient(700px 500px at 70% 30%, rgba(130,90,255,.4), transparent 65%), radial-gradient(600px 400px at 0% 100%, rgba(46,242,168,.18), transparent 60%), linear-gradient(rgba(150,130,255,.07) 1px, transparent 1px) 0 0 / 48px 48px, linear-gradient(90deg, rgba(150,130,255,.07) 1px, transparent 1px) 0 0 / 48px 48px, #0A0814',
          padding: 48,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
          style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 21 }}
        >
          <span style={{ width: 38, height: 38, borderRadius: 11, background: '#2EF2A8', color: '#0B0A12', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
            K
          </span>
          Kanon Light
        </a>

        <div style={{ position: 'relative', height: 380, maxWidth: 460, margin: '32px auto', width: '100%' }}>
          <div
            className="g1"
            style={{
              position: 'absolute',
              width: 170,
              height: 255,
              left: '4%',
              top: 50,
              transform: 'rotate(-8deg)',
              borderRadius: 16,
              boxShadow: '0 24px 50px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.14)',
              display: 'grid',
              placeItems: 'center',
              fontFamily: "'Sora', sans-serif",
              fontWeight: 800,
              fontSize: 44,
              color: 'rgba(255,255,255,.88)',
            }}
          >
            VS
          </div>
          <div
            className="g2"
            style={{
              position: 'absolute',
              width: 190,
              height: 285,
              left: '32%',
              top: 0,
              borderRadius: 16,
              boxShadow: '0 24px 50px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.14)',
              display: 'grid',
              placeItems: 'center',
              fontFamily: "'Sora', sans-serif",
              fontWeight: 800,
              fontSize: 52,
              color: 'rgba(255,255,255,.88)',
            }}
          >
            FR
            <span className="chip t-goated" style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 11 }}>
              <i />GOATED
            </span>
          </div>
          <div
            className="g3"
            style={{
              position: 'absolute',
              width: 170,
              height: 255,
              right: '2%',
              top: 80,
              transform: 'rotate(8deg)',
              borderRadius: 16,
              boxShadow: '0 24px 50px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.14)',
              display: 'grid',
              placeItems: 'center',
              fontFamily: "'Sora', sans-serif",
              fontWeight: 800,
              fontSize: 44,
              color: 'rgba(255,255,255,.88)',
            }}
          >
            MO
            <span className="chip t-master" style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 11 }}>
              <i />Masterpiece
            </span>
          </div>
        </div>

        <div>
          <h2 className="h" style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800 }}>Welcome back.</h2>
          <p className="muted" style={{ margin: '14px 0 0', fontSize: 16, lineHeight: 1.55, maxWidth: 380 }}>
            Your library, verdicts and circle are right where you left them.
          </p>
        </div>
      </aside>

      <main style={{ flex: '1 1 520px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 32px' }}>
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div className="eyebrow">Log in</div>
          <h1 className="h" style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>Good to see you</h1>
          <p className="muted" style={{ margin: '8px 0 26px', fontSize: 15, lineHeight: 1.5 }}>
            Use your username, email or mobile number.
          </p>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="login-id">
              Username, email or mobile
            </label>
            <input
              id="login-id"
              className="in"
              placeholder="lin"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="login-pw">
                Password
              </label>
              <button
                type="button"
                onClick={() => showToast('Password reset link sent')}
                style={{ background: 'none', border: 0, fontSize: 13, color: '#2EF2A8', fontWeight: 600, cursor: 'pointer' }}
              >
                Forgot password?
              </button>
            </div>
            <input
              id="login-pw"
              className="in"
              type="password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loginUser(identifier)}
            />
          </div>

          <button
            type="button"
            className="btn mint lg glow"
            style={{ width: '100%', marginTop: 6 }}
            onClick={() => loginUser(identifier)}
          >
            Log in
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '22px 0', color: '#6F6A88', fontSize: 13 }}>
            <span style={{ flex: 1, height: 1, background: '#2D2842' }} />
            or
            <span style={{ flex: 1, height: 1, background: '#2D2842' }} />
          </div>

          <button
            type="button"
            className="btn ghost lg"
            style={{ width: '100%' }}
            onClick={() => {
              showToast('One-time code sent — signed in!');
              loginUser(identifier);
            }}
          >
            Send a code to my mobile
          </button>

          <p className="muted" style={{ textAlign: 'center', fontSize: 14, margin: '24px 0 0' }}>
            New here?{' '}
            <a
              href="#register"
              onClick={(e) => {
                e.preventDefault();
                navigate('register');
              }}
              style={{ color: '#2EF2A8', fontWeight: 600 }}
            >
              Create an account
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
