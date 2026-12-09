import React from 'react';
import { useApp } from '../context/AppContext';

const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11l9-8 9 8" />
        <path d="M5 10v10h14V10" />
      </svg>
    ),
  },
  {
    id: 'explore',
    label: 'Explore',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M15.5 8.5l-2 5-5 2 2-5z" />
      </svg>
    ),
  },
  {
    id: 'library',
    label: 'Library',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3h12v18l-6-4-6 4z" />
      </svg>
    ),
  },
  {
    id: 'collections',
    label: 'Collections',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <rect x="13" y="13" width="8" height="8" rx="2" />
      </svg>
    ),
  },
  {
    id: 'kanongram',
    label: 'Kanongram',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
    ),
  },
  {
    id: 'taste',
    label: 'Taste',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="9" cy="12" r="6" />
        <circle cx="15" cy="12" r="6" />
      </svg>
    ),
  },
  {
    id: 'academy',
    label: 'Academy',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 9l10-5 10 5-10 5z" />
        <path d="M6 11v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
];

function getActiveSection(page) {
  if (page === 'title' || page === 'explore') return 'explore';
  if (page === 'collection' || page === 'collections') return 'collections';
  if (page.startsWith('kanongram')) return 'kanongram';
  if (page.startsWith('taste')) return 'taste';
  return page;
}

export default function Header({ hud = false }) {
  const { state, route, navigate, searchQuery, setSearchQuery } = useApp();
  const active = getActiveSection(route.page);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate('explore');
  };

  return (
    <header className={`kl-header ${hud ? 'hud-header' : ''}`}>
      <div
        className="wrap"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          minHeight: 72,
          flexWrap: 'wrap',
          paddingTop: 10,
          paddingBottom: 10,
        }}
      >
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontFamily: "'Sora', sans-serif",
            fontWeight: 700,
            fontSize: 19,
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: '#2EF2A8',
              color: '#0B0A12',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
            }}
          >
            K
          </span>
          Kanon Light
        </a>

        <nav className="nav" aria-label="Main">
          {NAV_ITEMS.map((item) => {
            const isOn = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={isOn ? 'on' : ''}
                aria-label={item.label}
                aria-current={isOn ? 'page' : undefined}
                title={item.label}
                onClick={() => navigate(item.id)}
              >
                {isOn ? item.label : item.icon}
              </button>
            );
          })}
        </nav>

        <div style={{ flex: 1 }} />

        <form
          onSubmit={handleSearchSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            height: 44,
            padding: '0 16px',
            borderRadius: 999,
            background: '#191626',
            border: '1px solid #2D2842',
            minWidth: 230,
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#A9A7B8"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            aria-label="Search titles"
            placeholder="Search anime, manga, manhwa, novels"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (route.page !== 'explore' && e.target.value.trim().length > 0) {
                navigate('explore');
              }
            }}
            style={{
              flex: 1,
              background: 'none',
              border: 0,
              color: '#F2F2F3',
              fontSize: 14,
              outline: 'none',
              minWidth: 0,
            }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              style={{
                background: 'none',
                border: 0,
                color: '#A9A7B8',
                cursor: 'pointer',
                fontSize: 16,
                lineHeight: 1,
                padding: 0,
              }}
            >
              ×
            </button>
          )}
        </form>

        {state.user.loggedIn ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => navigate('profile', { username: state.user.username })}
              title={`Profile (${state.user.username})`}
              aria-label="Open your profile"
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: '#2D2842',
                border: '1px solid #4B4272',
                color: '#F2F2F3',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {state.user.initial}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn ghost"
              onClick={() => navigate('login')}
            >
              Log in
            </button>
            <button
              type="button"
              className="btn mint"
              onClick={() => navigate('register')}
            >
              Sign up
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
