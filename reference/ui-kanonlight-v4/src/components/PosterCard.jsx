import React from 'react';
import { VERDICT_MAP } from '../data/mockData';
import { useApp } from '../context/AppContext';

export default function PosterCard({
  item,
  rank,
  note,
  compact = false,
  fluid = false,
  showVerdict = true,
}) {
  const { state, navigate } = useApp();
  const userVerdict = state.verdicts[item.id];
  const tierKey = userVerdict || item.communityTier;
  const tier = VERDICT_MAP[tierKey];

  return (
    <a
      href={`#title-${item.id}`}
      className={fluid ? 'item' : 'card'}
      onClick={(e) => {
        e.preventDefault();
        navigate('title', { id: item.id });
      }}
      style={fluid ? { width: '100%' } : undefined}
    >
      <div className={`poster ${item.g}`}>
        {!compact && <span className="type">{item.type}</span>}
        {rank != null && <span className="rank">{rank}</span>}
        <div
          className="ini"
          style={compact ? { fontSize: 34 } : undefined}
        >
          {item.ini}
        </div>
        <div className="scrim" />
        {showVerdict && tier && (
          <span
            className={`chip ${tier.cls} v`}
            title={userVerdict ? `Your verdict: ${tier.name}` : `Community: ${tier.name}`}
          >
            <i />
            {tier.name}
          </span>
        )}
      </div>
      <div
        style={{
          marginTop: compact ? 8 : 12,
          fontWeight: 600,
          fontSize: compact ? 13 : fluid ? 16 : 15,
          lineHeight: 1.3,
        }}
      >
        {item.title}
      </div>
      {!compact && (
        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
          {item.meta}
        </div>
      )}
      {note && (
        <p
          style={{
            margin: '10px 0 0',
            fontSize: 13,
            lineHeight: 1.5,
            color: '#C9C6DA',
          }}
        >
          {note}
        </p>
      )}
    </a>
  );
}
