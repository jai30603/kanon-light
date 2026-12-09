import React from 'react';
import { useApp } from '../context/AppContext';

const SUBS = [
  { id: 'kanongram', label: 'Feed' },
  { id: 'kanongram-vibe', label: 'Vibe' },
  { id: 'kanongram-arena', label: 'Arena' },
  { id: 'kanongram-clubs', label: 'Clubs' },
  { id: 'kanongram-chats', label: 'Chats' },
];

export default function KanongramSubnav() {
  const { route, navigate } = useApp();
  return (
    <nav className="sub" aria-label="Kanongram" style={{ marginBottom: 24 }}>
      {SUBS.map((s) => (
        <button
          key={s.id}
          type="button"
          className={route.page === s.id ? 'on' : ''}
          onClick={() => navigate(s.id)}
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}
