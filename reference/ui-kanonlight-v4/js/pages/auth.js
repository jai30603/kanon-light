import { ICONS } from '../icons.js';
import { store, showToast } from '../store.js';
import { esc } from '../components.js';

let regStep = 1;
let regDraft = { username: '', email: '', phone: '98765 43210', codePrefix: '+91 IN' };

export function renderRegister() {
  const st = regStep;
  return `
    <div style="width:100%;min-height:100vh;display:flex;flex-wrap:wrap;background:#0B0A12">
      <aside style="flex:1 1 520px;min-height:100vh;position:relative;overflow:hidden;background:radial-gradient(700px 500px at 70% 30%,rgba(130,90,255,.4),transparent 65%),radial-gradient(600px 400px at 0% 100%,rgba(46,242,168,.18),transparent 60%),linear-gradient(rgba(150,130,255,.07) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,rgba(150,130,255,.07) 1px,transparent 1px) 0 0/48px 48px,#0A0814;padding:48px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between">
        <a href="#/home" style="display:flex;align-items:center;gap:10px;font-family:'Sora',sans-serif;font-weight:700;font-size:21px"><span style="width:38px;height:38px;border-radius:11px;background:#2EF2A8;color:#0B0A12;display:grid;place-items:center;font-weight:800">K</span>Kanon Light</a>
        <div style="position:relative;height:420px;max-width:460px;margin:0 auto;width:100%">
          <div class="pst g1" style="width:170px;height:255px;left:4%;top:60px;transform:rotate(-8deg);font-size:44px">VS<span class="chip t-master" style="position:absolute;left:10px;bottom:10px;font-size:11px;font-family:'Inter',sans-serif"><i></i>Masterpiece</span></div>
          <div class="pst g2" style="width:190px;height:285px;left:32%;top:0;font-size:52px">FR<span class="chip t-goated" style="position:absolute;left:10px;bottom:10px;font-size:11px;font-family:'Inter',sans-serif"><i></i>GOATED</span></div>
          <div class="pst g3" style="width:170px;height:255px;right:2%;top:90px;transform:rotate(8deg);font-size:44px">MO</div>
        </div>
        <div>
          <h2 class="h" style="font-size:40px;line-height:1.1;font-weight:800">Rate it.<br>Rank it.<br>Find your people.</h2>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:24px;font-size:15px;color:#DAD8E6">
            <div>One real person per account, confirmed with a mobile number.</div>
            <div>Your number is never shown to anyone, anywhere.</div>
            <div>Six verdict tiers, from GOATED to Skip.</div>
          </div>
        </div>
      </aside>

      <main style="flex:1 1 520px;display:flex;align-items:center;justify-content:center;padding:48px 32px;box-sizing:border-box">
        <div style="width:100%;max-width:440px">
          <div style="display:flex;gap:8px">
            <div style="flex:1"><div class="stp ${st >= 1 ? 'on' : ''}"></div><div class="stl ${st >= 1 ? 'on' : ''}">Details</div></div>
            <div style="flex:1"><div class="stp ${st >= 2 ? 'on' : ''}"></div><div class="stl ${st >= 2 ? 'on' : ''}">Verify</div></div>
            <div style="flex:1"><div class="stp ${st >= 3 ? 'on' : ''}"></div><div class="stl ${st >= 3 ? 'on' : ''}">Done</div></div>
          </div>

          ${st === 1 ? `
            <div style="margin-top:28px">
              <div class="eyebrow">Step 1 of 3</div>
              <h1 class="h" style="font-size:32px;font-weight:800;margin-top:8px">Create your account</h1>
              <p class="muted" style="margin:8px 0 24px;font-size:15px;line-height:1.5">It takes a minute. We use your mobile number only to confirm you're a real person.</p>
              <div class="auth-field"><label class="lbl" for="reg-u">Username</label><input id="reg-u" class="in" placeholder="yourname" value="${esc(regDraft.username)}"><div class="help">Letters, numbers and underscores. This is public.</div></div>
              <div class="auth-field"><label class="lbl" for="reg-e">Email</label><input id="reg-e" class="in" type="email" placeholder="you@example.com" value="${esc(regDraft.email)}"></div>
              <div class="auth-field"><label class="lbl" for="reg-p">Password</label><input id="reg-p" class="in" type="password" placeholder="At least 8 characters"></div>
              <div class="auth-field">
                <label class="lbl" for="reg-m">Mobile number <span style="color:#2EF2A8">(required)</span></label>
                <div style="display:flex;gap:8px">
                  <select id="reg-cc" class="in" aria-label="Country code" style="width:104px;flex:none"><option>+91 IN</option><option>+1 US</option><option>+44 UK</option><option>+81 JP</option></select>
                  <input id="reg-m" class="in" inputmode="numeric" placeholder="98765 43210" value="${esc(regDraft.phone)}">
                </div>
                <div class="help">One account per number. Never shown on your profile or shared. We send one 6-digit code.</div>
              </div>
              <label style="display:flex;gap:12px;align-items:flex-start;font-size:14px;line-height:1.5;color:#DAD8E6;margin-bottom:22px">
                <input id="reg-agree" type="checkbox" checked style="width:20px;height:20px;accent-color:#2EF2A8;margin-top:1px;flex:none">
                I agree to the Terms and the Privacy Policy, and that I am old enough to use Kanon Light.
              </label>
              <button type="button" class="btn mint lg" id="reg-to-2" style="width:100%">Send verification code</button>
              <p class="muted" style="text-align:center;font-size:14px;margin:20px 0 0">Already have an account? <a href="#/login" style="color:#2EF2A8;font-weight:600">Log in</a></p>
            </div>
          ` : st === 2 ? `
            <div style="margin-top:28px">
              <div class="eyebrow">Step 2 of 3</div>
              <h1 class="h" style="font-size:32px;font-weight:800;margin-top:8px">Enter the code</h1>
              <p class="muted" style="margin:8px 0 24px;font-size:15px;line-height:1.5">We sent a 6-digit code to <b style="color:#F2F2F3">+91 98••• ••210</b>.</p>
              <div role="group" aria-label="Verification code" style="display:flex;gap:8px;justify-content:space-between;margin-bottom:14px">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 1" value="4">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 2" value="8">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 3" value="2">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 4" value="9">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 5" value="1">
                <input class="in otp" inputmode="numeric" maxlength="1" aria-label="Digit 6" value="7">
              </div>
              <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:24px">
                <span class="muted">Resend code in 0:28</span>
                <button type="button" id="reg-to-1" style="background:none;border:0;color:#2EF2A8;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit;min-height:44px">Change number</button>
              </div>
              <button type="button" class="btn mint lg" id="reg-to-3" style="width:100%">Verify and create account</button>
              <p class="help" style="text-align:center;margin-top:16px">The code expires after 10 minutes. After 5 wrong tries you will need a new code.</p>
            </div>
          ` : `
            <div style="margin-top:28px;text-align:center">
              <div style="width:84px;height:84px;border-radius:50%;margin:16px auto 22px;display:grid;place-items:center;background:rgba(46,242,168,.12);box-shadow:0 0 0 2px #2EF2A8,0 0 40px rgba(46,242,168,.4)">${ICONS.check}</div>
              <div class="eyebrow">You're in</div>
              <h1 class="h" style="font-size:32px;font-weight:800;margin-top:8px">Welcome to Kanon Light</h1>
              <p class="muted" style="margin:10px 0 26px;font-size:15px;line-height:1.5">Your number is verified. Start with five quick ratings and we'll build your Taste Circle.</p>
              <a class="btn mint lg" href="#/explore" style="width:100%">Rate my first titles</a>
              <a class="btn ghost lg" href="#/home" style="width:100%;margin-top:12px">Skip for now</a>
            </div>
          `}
        </div>
      </main>
    </div>
  `;
}

export function renderLogin() {
  return `
    <div style="width:100%;min-height:100vh;display:flex;flex-wrap:wrap;background:#0B0A12">
      <aside style="flex:1 1 520px;min-height:100vh;position:relative;overflow:hidden;background:radial-gradient(700px 500px at 70% 30%,rgba(130,90,255,.4),transparent 65%),radial-gradient(600px 400px at 0% 100%,rgba(46,242,168,.18),transparent 60%),linear-gradient(rgba(150,130,255,.07) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,rgba(150,130,255,.07) 1px,transparent 1px) 0 0/48px 48px,#0A0814;padding:48px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between">
        <a href="#/home" style="display:flex;align-items:center;gap:10px;font-family:'Sora',sans-serif;font-weight:700;font-size:21px"><span style="width:38px;height:38px;border-radius:11px;background:#2EF2A8;color:#0B0A12;display:grid;place-items:center;font-weight:800">K</span>Kanon Light</a>
        <div style="position:relative;height:380px;max-width:460px;margin:0 auto;width:100%">
          <div class="pst g1" style="width:170px;height:255px;left:4%;top:50px;transform:rotate(-8deg);font-size:44px">VS</div>
          <div class="pst g2" style="width:190px;height:285px;left:32%;top:0;font-size:52px">FR<span class="chip t-goated" style="position:absolute;left:10px;bottom:10px;font-size:11px;font-family:'Inter',sans-serif"><i></i>GOATED</span></div>
          <div class="pst g3" style="width:170px;height:255px;right:2%;top:80px;transform:rotate(8deg);font-size:44px">MO<span class="chip t-master" style="position:absolute;left:10px;bottom:10px;font-size:11px;font-family:'Inter',sans-serif"><i></i>Masterpiece</span></div>
        </div>
        <div>
          <h2 class="h" style="font-size:40px;line-height:1.1;font-weight:800">Welcome back.</h2>
          <p class="muted" style="margin:14px 0 0;font-size:16px;line-height:1.55;max-width:380px">Your library, verdicts and circle are right where you left them.</p>
        </div>
      </aside>

      <main style="flex:1 1 520px;display:flex;align-items:center;justify-content:center;padding:48px 32px;box-sizing:border-box">
        <div style="width:100%;max-width:420px">
          <div class="eyebrow">Log in</div>
          <h1 class="h" style="font-size:32px;font-weight:800;margin-top:8px">Good to see you</h1>
          <p class="muted" style="margin:8px 0 26px;font-size:15px;line-height:1.5">Use your username, email or mobile number.</p>
          <div class="auth-field"><label class="lbl" for="login-id">Username, email or mobile</label><input id="login-id" class="in" placeholder="lin" value="jail"></div>
          <div class="auth-field">
            <div style="display:flex;justify-content:space-between;align-items:baseline">
              <label class="lbl" for="login-pw">Password</label>
              <button type="button" onclick="alert('Password reset code sent to your verified mobile.')" style="background:none;border:0;font-size:13px;color:#2EF2A8;font-weight:600;cursor:pointer;font-family:inherit">Forgot password?</button>
            </div>
            <input id="login-pw" class="in" type="password" placeholder="Your password" value="••••••••">
          </div>
          <button type="button" class="btn mint lg" id="login-submit-btn" style="width:100%;margin-top:6px">Log in</button>
          <div style="display:flex;align-items:center;gap:14px;margin:22px 0;color:#6F6A88;font-size:13px"><span style="flex:1;height:1px;background:#2D2842"></span>or<span style="flex:1;height:1px;background:#2D2842"></span></div>
          <button type="button" class="btn ghost lg" id="login-otp-btn" style="width:100%">Send a code to my mobile</button>
          <p class="muted" style="text-align:center;font-size:14px;margin:24px 0 0">New here? <a href="#/register" style="color:#2EF2A8;font-weight:600">Create an account</a></p>
          <p class="muted" style="text-align:center;font-size:12px;margin:28px 0 0">Design mockup.</p>
        </div>
      </main>
    </div>
  `;
}

export function bindAuth(root, rerender) {
  root.querySelector('#reg-to-2')?.addEventListener('click', () => {
    const u = root.querySelector('#reg-u')?.value.trim() || 'newuser';
    const e = root.querySelector('#reg-e')?.value.trim();
    const m = root.querySelector('#reg-m')?.value.trim();
    if (!m) { showToast('Mobile number is required'); return; }
    regDraft.username = u;
    regDraft.email = e;
    regDraft.phone = m;
    regStep = 2;
    rerender();
  });

  root.querySelector('#reg-to-1')?.addEventListener('click', () => { regStep = 1; rerender(); });
  root.querySelector('#reg-to-3')?.addEventListener('click', () => {
    const uname = regDraft.username || 'jail';
    store.update((s) => {
      s.user = { username: uname, initial: uname.charAt(0).toUpperCase(), verified: true };
    });
    regStep = 3;
    rerender();
  });

  const doLogin = () => {
    const raw = root.querySelector('#login-id')?.value.trim() || 'jail';
    const uname = raw.includes('@') ? raw.split('@')[0] : raw;
    store.update((s) => {
      s.user = { username: uname, initial: uname.charAt(0).toUpperCase(), verified: true };
    });
    regStep = 1;
    showToast(`Welcome back, ${uname}`);
    location.hash = '#/home';
  };

  root.querySelector('#login-submit-btn')?.addEventListener('click', doLogin);
  root.querySelector('#login-otp-btn')?.addEventListener('click', () => {
    showToast('6-digit login code sent');
    doLogin();
  });
}
