import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TITLES, VERDICT_TIERS } from '../data/mockData';
import { VerdictTierIcon } from './VerdictPicker';

export default function GlobalModals() {
  const {
    state,
    setState,
    modal,
    setModal,
    createCollection,
    addTitleToCollection,
    showToast,
    navigate,
  } = useApp();

  const [colTitle, setColTitle] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colFirst, setColFirst] = useState(TITLES[0].id);

  const [pollQ, setPollQ] = useState('');
  const [pollOpt1, setPollOpt1] = useState('Masterpiece');
  const [pollOpt2, setPollOpt2] = useState('Solid');
  const [pollOpt3, setPollOpt3] = useState('One-time watch');

  const [vsA, setVsA] = useState('frieren');
  const [vsB, setVsB] = useState('vinland-saga');

  if (!modal) return null;

  const close = () => setModal(null);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-card">
        {modal.type === 'verdict-guide' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="h" style={{ fontSize: 24 }}>Six verdict tiers</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <p className="muted" style={{ fontSize: 14, margin: '0 0 18px', lineHeight: 1.5 }}>
              Every tier has its own color, shape, and label, so none relies on color alone.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              {VERDICT_TIERS.map((t) => (
                <div
                  key={t.key}
                  className={t.cls}
                  style={{ borderRadius: 16, padding: 14, border: '1px solid', display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 20, height: 20, display: 'inline-flex' }}>
                      <VerdictTierIcon tierKey={t.key} />
                    </span>
                    <strong style={{ fontFamily: "'Sora', sans-serif", fontSize: 16 }}>{t.name}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#DAD8E6', lineHeight: 1.45 }}>{t.desc}</p>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18 }}>
              <span className="muted" style={{ fontSize: 12, width: 38 }}>Best</span>
              {VERDICT_TIERS.map((t) => (
                <div key={t.key} style={{ height: 8, borderRadius: 4, flex: 1, background: t.color }} />
              ))}
              <span className="muted" style={{ fontSize: 12, width: 38, textAlign: 'right' }}>Worst</span>
            </div>
          </div>
        )}

        {modal.type === 'create-collection' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Create collection</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Title</label>
                <input
                  className="field"
                  placeholder="e.g. Late night sci-fi essentials"
                  value={colTitle}
                  onChange={(e) => setColTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Description</label>
                <textarea
                  className="field"
                  rows={3}
                  placeholder="What ties these titles together?"
                  value={colDesc}
                  onChange={(e) => setColDesc(e.target.value)}
                />
              </div>
              <div>
                <label className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>First title</label>
                <select className="field" value={colFirst} onChange={(e) => setColFirst(e.target.value)}>
                  {TITLES.map((t) => (
                    <option key={t.id} value={t.id}>{t.title} ({t.type})</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="btn mint"
                onClick={() => {
                  createCollection({ title: colTitle, description: colDesc, firstTitleId: colFirst });
                  setColTitle('');
                  setColDesc('');
                  close();
                }}
              >
                Create collection
              </button>
            </div>
          </div>
        )}

        {modal.type === 'add-to-collection' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Add to collection</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {state.collections.map((c) => {
                const has = c.items.some((it) => it.titleId === modal.titleId);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="cc"
                    style={{ border: '1px solid #2D2842', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => {
                      addTitleToCollection(c.id, modal.titleId);
                      close();
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{c.title}</div>
                      <div className="muted" style={{ fontSize: 12 }}>by {c.by} · {c.items.length} titles</div>
                    </div>
                    <span className={`chip ${has ? 'mint-chip' : 't-none'}`}>
                      {has ? 'Added' : '+ Add'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {modal.type === 'trailer' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="h" style={{ fontSize: 22 }}>{modal.title} — Trailer</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div
              style={{
                aspectRatio: '16/9',
                borderRadius: 16,
                background: 'radial-gradient(circle at 70% 30%, rgba(150,110,255,.4), transparent 60%), linear-gradient(160deg, #1F3F85, #0B0A12)',
                display: 'grid',
                placeItems: 'center',
                textAlign: 'center',
                padding: 24,
              }}
            >
              <div>
                <div className="h" style={{ fontSize: 20, marginBottom: 8 }}>{modal.title} Official Preview</div>
                <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                  Plays from YouTube embed in production. Nothing is uploaded to Kanon Light.
                </p>
              </div>
            </div>
          </div>
        )}

        {modal.type === 'start-poll' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Start a poll</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                className="field"
                placeholder="Ask the community a question..."
                value={pollQ}
                onChange={(e) => setPollQ(e.target.value)}
              />
              <input className="field" value={pollOpt1} onChange={(e) => setPollOpt1(e.target.value)} placeholder="Option 1" />
              <input className="field" value={pollOpt2} onChange={(e) => setPollOpt2(e.target.value)} placeholder="Option 2" />
              <input className="field" value={pollOpt3} onChange={(e) => setPollOpt3(e.target.value)} placeholder="Option 3" />
              <button
                type="button"
                className="btn mint"
                onClick={() => {
                  const q = pollQ.trim() || 'Which tier fits best?';
                  const opts = [pollOpt1, pollOpt2, pollOpt3].filter((x) => x.trim());
                  setState((prev) => ({
                    ...prev,
                    arena: {
                      ...prev.arena,
                      customPolls: [
                        {
                          id: 'cp_' + Date.now(),
                          username: prev.user.username,
                          initial: prev.user.initial,
                          question: q,
                          options: opts.map((label) => ({ label, votes: 1 })),
                          votedIndex: null,
                        },
                        ...prev.arena.customPolls,
                      ],
                    },
                  }));
                  setPollQ('');
                  showToast('Poll published in Arena');
                  close();
                }}
              >
                Publish poll
              </button>
            </div>
          </div>
        )}

        {modal.type === 'start-versus' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Start a versus</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Contender A</label>
                <select className="field" value={vsA} onChange={(e) => setVsA(e.target.value)}>
                  {TITLES.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
              <div>
                <label className="muted" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Contender B</label>
                <select className="field" value={vsB} onChange={(e) => setVsB(e.target.value)}>
                  {TITLES.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
              <button
                type="button"
                className="btn mint"
                onClick={() => {
                  const a = TITLES.find((t) => t.id === vsA) || TITLES[0];
                  const b = TITLES.find((t) => t.id === vsB) || TITLES[1];
                  setState((prev) => ({
                    ...prev,
                    arena: {
                      ...prev.arena,
                      customVersus: [
                        { id: 'cv_' + Date.now(), ga: a.g, gb: b.g, a: a.title, b: b.title, pa: 50, pb: 50, votes: '1', end: 'in 7 days' },
                        ...prev.arena.customVersus,
                      ],
                    },
                  }));
                  showToast('Versus created');
                  close();
                }}
              >
                Launch versus
              </button>
            </div>
          </div>
        )}

        {modal.type === 'share-title-chat' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Share a title</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
              {TITLES.slice(0, 8).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="cc"
                  style={{ border: '1px solid #2D2842', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                  onClick={() => {
                    modal.onSelect(t.id);
                    close();
                  }}
                >
                  <div className={`mini ${t.g}`} style={{ width: 34, height: 48, fontSize: 12 }}>{t.ini}</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{t.title}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {modal.type === 'group-compare' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="h" style={{ fontSize: 22 }}>Group compare</h2>
              <button className="btn ghost sm" type="button" onClick={close}>Close</button>
            </div>
            <p className="muted" style={{ fontSize: 14, margin: '0 0 16px', lineHeight: 1.5 }}>
              Titles that your group ({state.tasteSettings.groupMembers.join(', ')}) all rated highly:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {['frieren', 'vinland-saga', 'monster'].map((id) => {
                const t = TITLES.find((x) => x.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    className="cc"
                    style={{ border: '1px solid #2D2842', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => {
                      close();
                      navigate('title', { id });
                    }}
                  >
                    <div className={`mini ${t.g}`}>{t.ini}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{t.title}</div>
                      <div className="muted" style={{ fontSize: 12 }}>3/3 members rated Masterpiece or GOATED</div>
                    </div>
                    <span className="chip mint-chip">100% overlap</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
