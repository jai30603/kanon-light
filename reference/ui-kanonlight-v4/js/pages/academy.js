import { ACADEMY_EXAMS } from '../data.js';
import { store, showToast } from '../store.js';
import { headerHtml, esc } from '../components.js';

let acadFilter = 'All';
let certFilter = 'all';

// Interactive exam-taking state
let takingExamId = null;
let qIdx = 0;
let answers = [];
let examSubmitted = false;
let examAttempts = [];

function ensureExamState(exam) {
  if (takingExamId !== exam.id || answers.length !== exam.questions.length) {
    takingExamId = exam.id;
    qIdx = 0;
    answers = new Array(exam.questions.length).fill(null);
    examSubmitted = false;
  }
}

export function renderAcademy(sub = 'catalog', param = null) {
  if (sub === 'exam' && param) return renderExamDetail(param);
  if (sub === 'take' && param) return renderExamTaking(param);
  if (sub === 'certificates') return renderMyCertificates();
  if (sub === 'certificate' && param) return renderCertificatePrint(param);
  return renderAcademyCatalog();
}

function renderAcademyCatalog() {
  const certs = store.state.certificates || [];
  const totalExams = ACADEMY_EXAMS.length;
  const passedCount = ACADEMY_EXAMS.filter((ex) => certs.some((c) => c.examId === ex.id)).length;
  const pct = totalExams ? Math.round((passedCount / totalExams) * 100) : 0;

  const filters = ['All', 'Beginner', 'Intermediate', 'Not passed yet'];
  const list = ACADEMY_EXAMS.filter((ex) => {
    const earned = certs.some((c) => c.examId === ex.id);
    if (acadFilter === 'Not passed yet') return !earned;
    if (acadFilter !== 'All' && ex.level !== acadFilter) return false;
    return true;
  });

  const firstExam = ACADEMY_EXAMS[0];

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('academy')}
      <main class="wrap" style="padding-top:32px;padding-bottom:64px">
        <section class="ui2-hud" style="padding:40px;border-radius:26px;border:1px solid #2D2842;margin-bottom:24px">
          <div class="eyebrow">Kanon Academy</div>
          <h1 class="h" style="font-size:44px;line-height:1.08;font-weight:800;margin-top:8px;max-width:640px">Prove your taste. Earn a certificate.</h1>
          <p class="muted" style="margin:12px 0 22px;font-size:16px;max-width:560px;line-height:1.55">Short quizzes on the series and creators you know best. Pass one and you get a certificate you can print or save as a PDF.</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            ${firstExam ? `<a class="btn mint" href="#/academy/exam/${esc(firstExam.id)}">Start with ${esc(firstExam.title)}</a>` : ''}
            <a class="btn ghost" href="#/academy/certificates">My certificates (${certs.length})</a>
          </div>
          <div class="panel" style="margin-top:22px;padding:12px 16px;max-width:640px;font-size:13px;line-height:1.5;color:#DAD8E6">
            Kanon certificates are just for fun and for your profile. They are not an academic or professional qualification.
          </div>
        </section>

        <section class="panel" style="padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:28px">
          <div>
            <div class="muted" style="font-size:13px">Your progress</div>
            <div class="h" style="font-size:21px;font-weight:700;margin-top:4px">${passedCount} of ${totalExams} exams passed</div>
          </div>
          <div style="flex:1 1 240px;max-width:420px;height:10px;border-radius:999px;background:#221E33;overflow:hidden">
            <div style="width:${pct}%;height:100%;background:#2EF2A8;box-shadow:0 0 14px rgba(46,242,168,.5)"></div>
          </div>
          ${firstExam ? `<a class="btn ghost sm" href="#/academy/take/${esc(firstExam.id)}">Quick launch exam →</a>` : ''}
        </section>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px">
          ${filters.map((f) => `<button type="button" class="fil ${acadFilter === f ? 'on' : ''}" data-acad-filter="${esc(f)}">${esc(f)}</button>`).join('')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px">
          ${list.map((ex, i) => {
            const earned = certs.find((c) => c.examId === ex.id);
            const gCls = ['g1', 'g2', 'g3'][i % 3];
            const ini = ex.title.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
            return `
              <a href="#/academy/exam/${esc(ex.id)}" class="panel" style="display:flex;flex-direction:column;gap:14px;padding:22px">
                <div class="${gCls}" style="height:104px;border-radius:14px;display:grid;place-items:center;font-family:'Sora',sans-serif;font-weight:800;font-size:32px;color:rgba(255,255,255,.88)">${esc(ini)}</div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <span class="chip ${earned ? 'mint-chip' : 't-solid'}">${earned ? `Passed (${earned.score}/${earned.total})` : 'New'}</span>
                  <span class="chip t-none">${esc(ex.level)}</span>
                </div>
                <h2 class="h" style="font-size:21px">${esc(ex.title)}</h2>
                <p class="muted" style="margin:0;font-size:14px;line-height:1.55;flex:1">${esc(ex.desc)}</p>
                <div class="muted" style="display:flex;gap:16px;font-size:13px">
                  <span><b style="color:#F2F2F3">${ex.questions.length}</b> questions</span>
                  <span><b style="color:#F2F2F3">${esc(ex.duration)}</b></span>
                  <span>Pass <b style="color:#F2F2F3">${ex.passScore}/${ex.questions.length}</b></span>
                </div>
              </a>
            `;
          }).join('')}
        </div>
      </main>
    </div>
  `;
}

function renderExamDetail(examId) {
  const ex = ACADEMY_EXAMS.find((e) => e.id === examId) || ACADEMY_EXAMS[0];
  if (!ex) return renderAcademyCatalog();
  const earned = (store.state.certificates || []).find((c) => c.examId === ex.id);
  const attempts = examAttempts.filter((a) => a.examId === ex.id);
  const passPct = Math.round((ex.passScore / ex.questions.length) * 100);
  const user = store.state.user?.username || 'jail';

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('academy')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        <a href="#/academy" class="muted" style="font-size:14px;font-weight:600">← All exams</a>

        <section class="ui2-hud" style="margin-top:16px;padding:38px;border-radius:26px;border:1px solid #2D2842">
          <div class="eyebrow">${esc(ex.level)} Exam</div>
          <h1 class="h" style="font-size:40px;font-weight:800;margin-top:8px">${esc(ex.title)}</h1>
          <p class="muted" style="font-size:16px;line-height:1.55;max-width:600px;margin:12px 0 0">${esc(ex.desc)}</p>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;margin-top:20px">
          <div class="panel" style="padding:18px"><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.1em">Questions</div><div class="h" style="font-size:24px;margin-top:6px">${ex.questions.length}</div></div>
          <div class="panel" style="padding:18px"><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.1em">Time</div><div class="h" style="font-size:24px;margin-top:6px">${esc(ex.duration)}</div></div>
          <div class="panel" style="padding:18px"><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.1em">Pass mark</div><div class="h" style="font-size:24px;margin-top:6px">${passPct}%</div></div>
          <div class="panel" style="padding:18px"><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.1em">Badge</div><div class="h" style="font-size:20px;margin-top:8px;color:#2EF2A8">${esc(ex.badgeName)}</div></div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px;margin-top:22px;align-items:start">
          <div style="display:flex;flex-direction:column;gap:20px">
            <section class="panel" style="padding:24px">
              <h2 class="h" style="font-size:20px;margin-bottom:12px">Before you start</h2>
              <div style="display:flex;flex-direction:column;gap:10px;font-size:14px;color:#DAD8E6;line-height:1.5">
                <div>• Multiple choice. Pick one answer for each question.</div>
                <div>• Move freely back and forth between questions before submitting.</div>
                <div>• If you pass, correct answers are revealed and your certificate unlocks immediately.</div>
                <div>• If you do not pass, correct answers stay hidden so the challenge stays fair.</div>
              </div>
            </section>

            <section class="panel" style="padding:24px">
              <h2 class="h" style="font-size:20px;margin-bottom:12px">Your attempts</h2>
              ${attempts.length ? attempts.map((a, idx) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #221E33;font-size:14px">
                  <span>Attempt ${attempts.length - idx} · ${esc(a.when)}</span>
                  <span style="display:flex;gap:10px;align-items:center">
                    <b>${a.score} / ${a.total}</b>
                    <span class="chip ${a.passed ? 'mint-chip' : 't-skip'}">${a.passed ? 'Passed' : 'Not passed'}</span>
                  </span>
                </div>
              `).join('') : `<div class="muted" style="font-size:14px">No attempts yet in this session.${earned ? ` Passed earlier (${earned.score}/${earned.total}).` : ''}</div>`}
            </section>
          </div>

          <aside style="display:flex;flex-direction:column;gap:20px">
            <section class="panel" style="padding:26px;text-align:center">
              <div class="eyebrow">Ready?</div>
              <p class="muted" style="font-size:14px;line-height:1.5;margin:10px 0 18px">${earned ? 'You already earned this certificate, or you can retake to improve your score.' : 'Your exam attempt is ready to begin.'}</p>
              <a class="btn mint" href="#/academy/take/${esc(ex.id)}" id="acad-begin-btn" style="width:100%;box-sizing:border-box">${earned ? 'Retake exam' : 'Start exam'}</a>
              ${earned ? `<a class="btn ghost" href="#/academy/certificate/${esc(ex.id)}" style="width:100%;box-sizing:border-box;margin-top:10px">View certificate</a>` : ''}
            </section>

            <section class="panel" style="padding:22px">
              <div class="eyebrow">You earn</div>
              <div class="ui2-cert" style="margin-top:14px">
                <div class="ui2-cert-in">
                  <div style="font-size:10px;letter-spacing:.2em;color:#FFD166;text-transform:uppercase">Certificate</div>
                  <div class="h" style="font-size:18px;margin-top:4px">${esc(ex.title)}</div>
                  <div class="muted" style="font-size:11px;margin-top:4px">Awarded to @${esc(user)}</div>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  `;
}

function renderExamTaking(examId) {
  const ex = ACADEMY_EXAMS.find((e) => e.id === examId) || ACADEMY_EXAMS[0];
  if (!ex) return renderAcademyCatalog();
  ensureExamState(ex);

  const q = ex.questions[qIdx];
  const answered = answers.filter((a) => a !== null).length;
  const pct = Math.round(((qIdx + 1) / ex.questions.length) * 100);
  const score = answers.reduce((acc, a, idx) => acc + (a === ex.questions[idx].ans ? 1 : 0), 0);
  const passed = score >= ex.passScore;
  const pctScore = Math.round((score / ex.questions.length) * 100);

  return `
    <div style="width:100%;min-height:100vh;background:radial-gradient(800px 500px at 80% 0%,rgba(130,90,255,.22),transparent 65%),#0B0A12">
      <header style="display:flex;align-items:center;justify-content:space-between;padding:16px 32px;border-bottom:1px solid #2D2842;flex-wrap:wrap;gap:12px">
        <div style="display:flex;align-items:center;gap:14px">
          <a href="#/academy/exam/${esc(ex.id)}" class="muted" style="font-size:14px;font-weight:600">← Leave exam</a>
          <span class="h" style="font-size:18px;font-weight:700">${esc(ex.title)}</span>
        </div>
        <span class="chip t-warn">Duration: ${esc(ex.duration)}</span>
      </header>

      <main style="max-width:860px;margin:0 auto;padding:36px 24px 64px">
        ${!examSubmitted ? `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <span class="eyebrow">Question ${qIdx + 1} of ${ex.questions.length}</span>
            <span class="muted" style="font-size:14px">${answered} answered</span>
          </div>
          <div class="bar"><i style="width:${pct}%"></i></div>

          <section class="panel" style="margin-top:24px;padding:30px">
            <h1 class="h" style="font-size:26px;line-height:1.3;font-weight:700">${esc(q.q)}</h1>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:24px" role="radiogroup" aria-label="Answers">
              ${q.opts.map((opt, oi) => {
                const sel = answers[qIdx] === oi;
                return `
                  <button type="button" class="ui2-opt ${sel ? 'sel' : ''}" role="radio" aria-checked="${sel}" data-pick-opt="${oi}">
                    <span class="dot"></span>
                    <span>${esc(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </section>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:22px;gap:14px;flex-wrap:wrap">
            <button type="button" class="btn ghost" id="acad-prev-q" ${qIdx === 0 ? 'disabled' : ''}>Previous</button>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${ex.questions.map((_, k) => `
                <button type="button" class="ui2-nq ${k === qIdx ? 'cur' : answers[k] !== null ? 'done' : ''}" data-jump-q="${k}" aria-label="Question ${k + 1}">${k + 1}</button>
              `).join('')}
            </div>
            ${qIdx < ex.questions.length - 1
              ? `<button type="button" class="btn mint" id="acad-next-q">Next</button>`
              : `<button type="button" class="btn mint" id="acad-submit-exam" ${answered < ex.questions.length ? 'disabled' : ''}>Submit exam</button>`}
          </div>
          <p class="muted" style="font-size:13px;text-align:center;margin:18px 0 0">
            ${answered < ex.questions.length ? 'Answer all questions to unlock Submit.' : 'All answered. You can review questions before submitting.'}
          </p>
        ` : `
          <section class="panel" style="padding:44px 28px;text-align:center">
            <span class="chip ${passed ? 'mint-chip' : 't-skip'}">${passed ? 'Passed' : 'Not passed'}</span>
            <div class="h" style="font-size:64px;font-weight:800;margin-top:16px">${score} / ${ex.questions.length}</div>
            <div class="muted" style="font-size:15px;margin-top:6px">${pctScore}% · pass mark ${ex.passScore}/${ex.questions.length}</div>
            <h2 class="h" style="font-size:26px;margin-top:20px">${passed ? 'Nice work. Certificate unlocked.' : 'Not this time.'}</h2>
            <p class="muted" style="font-size:15px;line-height:1.6;max-width:500px;margin:10px auto 0">
              ${passed ? 'You cleared the pass mark. Your certificate is ready and the correct answers are shown below.' : `You need ${ex.passScore} of ${ex.questions.length} to pass. Answers remain hidden until you pass.`}
            </p>
            <div style="display:flex;gap:12px;justify-content:center;margin-top:26px;flex-wrap:wrap">
              ${passed ? `<a class="btn mint" href="#/academy/certificate/${esc(ex.id)}">View certificate</a>` : `<button type="button" class="btn mint" id="acad-retry-exam">Try again</button>`}
              <a class="btn ghost" href="#/academy">Back to Academy</a>
            </div>
          </section>

          ${passed ? `
            <section class="panel" style="margin-top:22px;padding:26px">
              <h3 class="h" style="font-size:18px;margin-bottom:12px">Correct answers</h3>
              ${ex.questions.map((item) => `
                <div style="padding:12px 0;border-bottom:1px solid #2D2842;font-size:14px;line-height:1.5">
                  <div style="font-weight:600">${esc(item.q)}</div>
                  <div style="margin-top:4px;color:#2EF2A8">${esc(item.opts[item.ans])}</div>
                </div>
              `).join('')}
            </section>
          ` : ''}
        `}
      </main>
    </div>
  `;
}

function renderMyCertificates() {
  const certs = store.state.certificates || [];
  const sampleFallback = certs.length ? certs : [
    { examId: 'anime-basics', title: 'Anime Basics', badgeName: 'Anime Scholar', score: 4, total: 5, date: 'Dec 2026', status: 'Valid' }
  ];
  const decorated = sampleFallback.map((c, idx) => ({
    ...c,
    status: c.status || (idx === 1 ? 'Expiring' : 'Valid')
  }));
  const shown = certFilter === 'all' ? decorated : decorated.filter((c) => c.status.toLowerCase() === certFilter);

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      ${headerHtml('academy')}
      <main class="wrap" style="padding-top:28px;padding-bottom:64px">
        <a href="#/academy" class="muted" style="font-size:14px;font-weight:600">← Academy</a>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap;margin-top:16px;margin-bottom:22px">
          <div>
            <div class="eyebrow">Your certificates</div>
            <h1 class="h" style="font-size:38px;font-weight:800;margin-top:6px">${decorated.length} certificate${decorated.length === 1 ? '' : 's'}</h1>
            <p class="muted" style="font-size:15px;margin:8px 0 0">Only you can see this page. Print one or save it as a PDF.</p>
          </div>
          <a class="btn ghost" href="#/academy">Take another exam</a>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px">
          ${[['all', 'All'], ['valid', 'Valid'], ['expiring', 'Expiring'], ['expired', 'Expired']].map(([k, lbl]) => `
            <button type="button" class="fil ${certFilter === k ? 'on' : ''}" data-cert-filter="${k}">${lbl}</button>
          `).join('')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px">
          ${shown.length ? shown.map((c) => `
            <article class="panel" style="padding:20px;display:flex;flex-direction:column;gap:14px">
              <div class="ui2-cert">
                <div class="ui2-cert-in">
                  <div style="font-size:10px;letter-spacing:.2em;color:#FFD166;text-transform:uppercase">Certificate</div>
                  <div class="h" style="font-size:19px;margin-top:4px">${esc(c.title)}</div>
                  <div class="muted" style="font-size:11px;margin-top:4px">Passed ${esc(c.date)}</div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span class="chip ${c.status === 'Expired' ? 't-skip' : c.status === 'Expiring' ? 't-warn' : 'mint-chip'}">${esc(c.status)}</span>
                <span class="muted" style="font-size:13px">Score ${c.score} / ${c.total}</span>
              </div>
              <div style="display:flex;gap:10px">
                <a class="btn mint sm" href="#/academy/certificate/${esc(c.examId)}" style="flex:1">View</a>
                <a class="btn ghost sm" href="#/academy/certificate/${esc(c.examId)}" style="flex:1">Print</a>
              </div>
            </article>
          `).join('') : `<div class="panel muted" style="grid-column:1/-1;text-align:center;padding:32px">No certificates match that filter.</div>`}
        </div>
      </main>
    </div>
  `;
}

function renderCertificatePrint(examId) {
  const certs = store.state.certificates || [];
  const cert = certs.find((c) => c.examId === examId)
    || (() => {
      const ex = ACADEMY_EXAMS.find((e) => e.id === examId) || ACADEMY_EXAMS[0];
      return { examId: ex.id, title: ex.title, badgeName: ex.badgeName, score: ex.passScore, total: ex.questions.length, date: 'Dec 2026' };
    })();
  const username = store.state.user?.username || 'jail';

  return `
    <div style="width:100%;min-height:100vh;background:#0B0A12">
      <header class="no-print" style="display:flex;align-items:center;justify-content:space-between;padding:16px 32px;border-bottom:1px solid #2D2842;flex-wrap:wrap;gap:12px">
        <a href="#/academy/certificates" class="muted" style="font-size:14px;font-weight:600">← My certificates</a>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span class="chip mint-chip">Valid</span>
          <button type="button" class="btn ghost sm" onclick="window.print()">Save as PDF</button>
          <button type="button" class="btn mint sm" onclick="window.print()">Print</button>
        </div>
      </header>

      <main style="padding:36px 24px 64px;display:flex;flex-direction:column;align-items:center">
        <div class="ui2-print-sheet">
          <div style="height:100%;box-sizing:border-box;border:3px solid #4A3490;padding:10px">
            <div style="height:100%;box-sizing:border-box;border:1px solid #9A86E0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;padding:36px 40px">
              <div style="display:flex;align-items:center;gap:10px;font-family:'Sora',sans-serif;font-weight:700;font-size:20px">
                <span style="width:34px;height:34px;border-radius:10px;background:#12101C;color:#2EF2A8;display:grid;place-items:center;font-weight:800">K</span>
                Kanon Light Academy
              </div>
              <div>
                <div style="font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:#4A3490;font-weight:600">Certificate of completion</div>
                <div style="font-size:15px;margin-top:22px;color:#5B5675">This certificate is awarded to</div>
                <h1 class="h" style="font-size:48px;font-weight:800;margin-top:8px;color:#12101C">${esc(username)}</h1>
                <div style="font-size:15px;margin-top:18px;color:#5B5675">for passing the exam</div>
                <h2 class="h" style="font-size:30px;font-weight:700;margin-top:8px;color:#4A3490">${esc(cert.title)}</h2>
                <div style="font-size:15px;margin-top:12px;color:#5B5675">with a score of ${cert.score} out of ${cert.total}</div>
              </div>
              <div style="width:100%;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;font-size:13px;color:#5B5675">
                <div style="text-align:left"><div style="font-weight:600;color:#1B1830">${esc(cert.date)}</div><div>Date passed</div></div>
                <div style="text-align:center;max-width:300px;font-size:11px;line-height:1.5">For fun and for your profile. Not an academic or professional qualification.</div>
                <div style="text-align:right"><div style="font-weight:600;color:#1B1830">KL-2026-0042</div><div>Certificate ID (sample)</div></div>
              </div>
            </div>
          </div>
        </div>
        <p class="muted no-print" style="font-size:13px;line-height:1.6;margin:24px 0 0;max-width:760px;text-align:center">
          Print tip: choose landscape, A4, and turn background graphics off to save ink.
        </p>
      </main>
    </div>
  `;
}

export function bindAcademy(root, rerender) {
  root.querySelectorAll('[data-acad-filter]').forEach((b) => {
    b.addEventListener('click', () => { acadFilter = b.dataset.acadFilter; rerender(); });
  });
  root.querySelectorAll('[data-cert-filter]').forEach((b) => {
    b.addEventListener('click', () => { certFilter = b.dataset.certFilter; rerender(); });
  });

  root.querySelector('#acad-begin-btn')?.addEventListener('click', () => {
    takingExamId = null;
  });

  root.querySelectorAll('[data-pick-opt]').forEach((b) => {
    b.addEventListener('click', () => {
      answers[qIdx] = Number(b.dataset.pickOpt);
      rerender();
    });
  });

  root.querySelectorAll('[data-jump-q]').forEach((b) => {
    b.addEventListener('click', () => {
      qIdx = Number(b.dataset.jumpQ);
      rerender();
    });
  });

  root.querySelector('#acad-prev-q')?.addEventListener('click', () => {
    qIdx = Math.max(0, qIdx - 1);
    rerender();
  });

  root.querySelector('#acad-next-q')?.addEventListener('click', () => {
    qIdx = Math.min(answers.length - 1, qIdx + 1);
    rerender();
  });

  root.querySelector('#acad-submit-exam')?.addEventListener('click', () => {
    const ex = ACADEMY_EXAMS.find((e) => e.id === takingExamId);
    if (!ex) return;
    const score = answers.reduce((acc, a, idx) => acc + (a === ex.questions[idx].ans ? 1 : 0), 0);
    const passed = score >= ex.passScore;
    examSubmitted = true;
    examAttempts.unshift({ examId: ex.id, score, total: ex.questions.length, passed, when: 'Just now' });
    if (passed) {
      store.update((s) => {
        s.certificates = s.certificates.filter((c) => c.examId !== ex.id);
        s.certificates.push({
          examId: ex.id,
          title: ex.title,
          badgeName: ex.badgeName,
          score,
          total: ex.questions.length,
          date: 'Dec 2026'
        });
      });
      showToast(`Passed ${score}/${ex.questions.length}! Certificate unlocked.`);
    } else {
      showToast(`Scored ${score}/${ex.questions.length}. Need ${ex.passScore} to pass.`);
    }
    rerender();
  });

  root.querySelector('#acad-retry-exam')?.addEventListener('click', () => {
    takingExamId = null;
    examSubmitted = false;
    rerender();
  });
}
