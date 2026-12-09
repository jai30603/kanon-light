import React, { useState } from 'react';
import Header from '../components/Header';
import { useApp } from '../context/AppContext';
import { ACADEMY_EXAMS } from '../data/mockData';

export default function AcademyPage() {
  const { state, earnCertificate, showToast } = useApp();
  const [activeExam, setActiveExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const startExam = (exam) => {
    setActiveExam(exam);
    setAnswers({});
    setSubmitted(false);
  };

  const score = activeExam
    ? activeExam.questions.reduce(
        (acc, q, idx) => acc + (answers[idx] === q.answer ? 1 : 0),
        0
      )
    : 0;
  const passed = activeExam && score >= 2;

  return (
    <div style={{ width: '100%', background: '#0B0A12', minHeight: '100vh' }}>
      <Header />
      <main className="wrap" style={{ paddingTop: 36, paddingBottom: 64 }}>
        <div style={{ marginBottom: 32 }}>
          <div className="eyebrow">Kanon Academy</div>
          <h1 className="h" style={{ fontSize: 44, fontWeight: 800, marginTop: 8 }}>
            Test your medium knowledge
          </h1>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 17, maxWidth: 620, lineHeight: 1.55 }}>
            Take a short exam, pass it (2/3 or better), and keep a printable certificate on your profile. Not an academic or professional qualification.
          </p>
        </div>

        {activeExam ? (
          <div className="panel" style={{ maxWidth: 720, margin: '0 auto', padding: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <div className="eyebrow">{activeExam.badge}</div>
                <h2 className="h" style={{ fontSize: 26, marginTop: 6 }}>{activeExam.title}</h2>
              </div>
              <button type="button" className="btn ghost sm" onClick={() => setActiveExam(null)}>
                Back to exams
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              {activeExam.questions.map((q, qi) => (
                <div key={qi} style={{ padding: 18, borderRadius: 16, background: '#191626' }}>
                  <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 12 }}>
                    {qi + 1}. {q.q}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {q.options.map((opt, oi) => {
                      const picked = answers[qi] === oi;
                      const isCorrect = submitted && q.answer === oi;
                      const isWrong = submitted && picked && q.answer !== oi;
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                          className={`opt ${picked ? 'mine' : ''}`}
                          style={{
                            borderColor: isCorrect ? '#2EF2A8' : isWrong ? '#F07478' : undefined,
                          }}
                        >
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {!submitted ? (
              <button
                type="button"
                className="btn mint"
                style={{ marginTop: 24, width: '100%' }}
                onClick={() => {
                  setSubmitted(true);
                  if (score >= 2) {
                    earnCertificate(activeExam.id);
                  } else {
                    showToast(`Scored ${score}/3 — need 2/3 to pass`);
                  }
                }}
              >
                Submit answers
              </button>
            ) : (
              <div
                style={{
                  marginTop: 24,
                  padding: 20,
                  borderRadius: 16,
                  border: `1px solid ${passed ? '#2EF2A8' : '#F07478'}`,
                  background: passed ? 'rgba(46,242,168,.08)' : 'rgba(240,116,120,.08)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div className="h" style={{ fontSize: 20 }}>
                    {passed ? `Passed! ${score}/3` : `Scored ${score}/3`}
                  </div>
                  <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                    {passed
                      ? `Certificate "${activeExam.badge}" is now on your profile.`
                      : 'Need at least 2/3 to earn the certificate.'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  {passed && (
                    <button type="button" className="btn mint sm" onClick={() => window.print()}>
                      Print certificate
                    </button>
                  )}
                  <button type="button" className="btn ghost sm" onClick={() => startExam(activeExam)}>
                    Retake
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
            {ACADEMY_EXAMS.map((ex) => {
              const earned = state.certificates.includes(ex.id);
              return (
                <div key={ex.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className={ex.g} style={{ height: 110, borderRadius: 14, display: 'grid', placeItems: 'center', fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: 22 }}>
                    {ex.badge}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="muted" style={{ fontSize: 12 }}>{ex.duration}</span>
                    {earned && <span className="chip mint-chip">Earned</span>}
                  </div>
                  <h2 className="h" style={{ fontSize: 20 }}>{ex.title}</h2>
                  <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, flex: 1 }}>
                    {ex.subtitle}
                  </p>
                  <button
                    type="button"
                    className={`btn ${earned ? 'ghost' : 'mint'}`}
                    onClick={() => startExam(ex)}
                  >
                    {earned ? 'Review / Retake exam' : 'Start exam'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
