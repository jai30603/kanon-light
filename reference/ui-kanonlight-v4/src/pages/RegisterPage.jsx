import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';

export default function RegisterPage() {
  const { navigate, loginUser, showToast } = useApp();
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [codePrefix, setCodePrefix] = useState('+91 IN');
  const [mobile, setMobile] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [otp, setOtp] = useState(['4', '8', '2', '', '', '']);
  const otpRefs = useRef([]);

  const handleOtpChange = (idx, val) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[idx] = digit;
    setOtp(next);
    if (digit && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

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

        <div style={{ position: 'relative', height: 400, maxWidth: 460, margin: '32px auto', width: '100%' }}>
          <div
            className="g1"
            style={{
              position: 'absolute',
              width: 170,
              height: 255,
              left: '4%',
              top: 60,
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
            <span className="chip t-master" style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 11 }}>
              <i />Masterpiece
            </span>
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
              top: 90,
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
          </div>
        </div>

        <div>
          <h2 className="h" style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800 }}>
            Rate it.<br />Rank it.<br />Find your people.
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24, fontSize: 15, color: '#DAD8E6' }}>
            <div>One real person per account, confirmed with a mobile number.</div>
            <div>Your number is never shown to anyone, anywhere.</div>
            <div>Six verdict tiers, from GOATED to Skip.</div>
          </div>
        </div>
      </aside>

      <main style={{ flex: '1 1 520px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 32px' }}>
        <div style={{ width: '100%', maxWidth: 440 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <div className={`stp ${step >= 1 ? 'on' : ''}`} />
              <div className={`stl ${step >= 1 ? 'on' : ''}`}>Details</div>
            </div>
            <div style={{ flex: 1 }}>
              <div className={`stp ${step >= 2 ? 'on' : ''}`} />
              <div className={`stl ${step >= 2 ? 'on' : ''}`}>Verify</div>
            </div>
            <div style={{ flex: 1 }}>
              <div className={`stp ${step >= 3 ? 'on' : ''}`} />
              <div className={`stl ${step >= 3 ? 'on' : ''}`}>Done</div>
            </div>
          </div>

          {step === 1 && (
            <div style={{ marginTop: 28 }}>
              <div className="eyebrow">Step 1 of 3</div>
              <h1 className="h" style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>Create your account</h1>
              <p className="muted" style={{ margin: '8px 0 24px', fontSize: 15, lineHeight: 1.5 }}>
                It takes a minute. We use your mobile number only to confirm you&apos;re a real person.
              </p>

              <div style={{ marginBottom: 18 }}>
                <label className="muted" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="reg-u">
                  Username
                </label>
                <input
                  id="reg-u"
                  className="in"
                  placeholder="yourname"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <div style={{ fontSize: 12, color: '#A9A7B8', marginTop: 6 }}>
                  Letters, numbers and underscores. This is public.
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label className="muted" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="reg-e">
                  Email
                </label>
                <input
                  id="reg-e"
                  className="in"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label className="muted" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="reg-p">
                  Password
                </label>
                <input
                  id="reg-p"
                  className="in"
                  type="password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label className="muted" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#DAD8E6' }} htmlFor="reg-m">
                  Mobile number <span style={{ color: '#2EF2A8' }}>(required)</span>
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    className="in"
                    aria-label="Country code"
                    value={codePrefix}
                    onChange={(e) => setCodePrefix(e.target.value)}
                    style={{ width: 104, flex: 'none' }}
                  >
                    <option>+91 IN</option>
                    <option>+1 US</option>
                    <option>+44 UK</option>
                    <option>+81 JP</option>
                  </select>
                  <input
                    id="reg-m"
                    className="in"
                    inputMode="numeric"
                    placeholder="98765 43210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#A9A7B8', marginTop: 6, lineHeight: 1.5 }}>
                  One account per number. Never shown on your profile or shared. We send one 6-digit code.
                </div>
              </div>

              <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.5, color: '#DAD8E6', marginBottom: 22 }}>
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  style={{ width: 20, height: 20, accentColor: '#2EF2A8', marginTop: 1, flex: 'none' }}
                />
                I agree to the Terms and the Privacy Policy, and that I am old enough to use Kanon Light.
              </label>

              <button
                type="button"
                className="btn mint lg glow"
                style={{ width: '100%' }}
                onClick={() => {
                  if (!agreed) {
                    showToast('Please accept the Terms to continue');
                    return;
                  }
                  setStep(2);
                }}
              >
                Send verification code
              </button>

              <p className="muted" style={{ textAlign: 'center', fontSize: 14, margin: '20px 0 0' }}>
                Already have an account?{' '}
                <a
                  href="#login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('login');
                  }}
                  style={{ color: '#2EF2A8', fontWeight: 600 }}
                >
                  Log in
                </a>
              </p>
            </div>
          )}

          {step === 2 && (
            <div style={{ marginTop: 28 }}>
              <div className="eyebrow">Step 2 of 3</div>
              <h1 className="h" style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>Enter the code</h1>
              <p className="muted" style={{ margin: '8px 0 24px', fontSize: 15, lineHeight: 1.5 }}>
                We sent a 6-digit code to <b style={{ color: '#F2F2F3' }}>{codePrefix.split(' ')[0]} {mobile || '98••• ••210'}</b>.
              </p>

              <div role="group" aria-label="Verification code" style={{ display: 'flex', gap: 8, justifyContent: 'space-between', marginBottom: 14 }}>
                {otp.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (otpRefs.current[i] = el)}
                    className="in otp"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Digit ${i + 1}`}
                    value={d}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 24 }}>
                <span className="muted" style={{ alignSelf: 'center' }}>Resend code in 0:28</span>
                <button
                  type="button"
                  style={{ background: 'none', border: 0, color: '#2EF2A8', fontWeight: 600, fontSize: 14, cursor: 'pointer', minHeight: 44 }}
                  onClick={() => setStep(1)}
                >
                  Change number
                </button>
              </div>

              <button
                type="button"
                className="btn mint lg glow"
                style={{ width: '100%' }}
                onClick={() => setStep(3)}
              >
                Verify and create account
              </button>
              <p style={{ fontSize: 12, color: '#A9A7B8', textAlign: 'center', marginTop: 16 }}>
                The code expires after 10 minutes. After 5 wrong tries you will need a new code.
              </p>
            </div>
          )}

          {step === 3 && (
            <div style={{ marginTop: 28, textAlign: 'center' }}>
              <div
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: '50%',
                  margin: '16px auto 22px',
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(46,242,168,.12)',
                  boxShadow: '0 0 0 2px #2EF2A8, 0 0 40px rgba(46,242,168,.4)',
                }}
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2EF2A8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5 9-10" />
                </svg>
              </div>
              <div className="eyebrow">You&apos;re in</div>
              <h1 className="h" style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>Welcome to Kanon Light</h1>
              <p className="muted" style={{ margin: '10px 0 26px', fontSize: 15, lineHeight: 1.5 }}>
                Your number is verified. Start with five quick ratings and we&apos;ll build your Taste Circle.
              </p>
              <button
                type="button"
                className="btn mint lg glow"
                style={{ width: '100%' }}
                onClick={() => {
                  loginUser(username || 'jail');
                  navigate('explore');
                }}
              >
                Rate my first titles
              </button>
              <button
                type="button"
                className="btn ghost lg"
                style={{ width: '100%', marginTop: 12 }}
                onClick={() => loginUser(username || 'jail')}
              >
                Skip for now
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
