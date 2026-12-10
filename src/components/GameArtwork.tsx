import React, { useState } from 'react';
import type { Game } from '../types/index.ts';

interface GameArtworkProps {
  game: Game;
  className?: string;
}

export const GameArtwork: React.FC<GameArtworkProps> = ({ game, className = 'aspect-[4/3]' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (game.artworkUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#0A1628] ${className}`}>
        <img
          src={game.artworkUrl}
          alt={`${game.name} — ${game.currencyLabel}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090805]/90 via-[#090805]/25 to-transparent" />
      </div>
    );
  }

  // Bespoke, domain-authentic vector key-art plates for games without bitmap uploads yet
  const renderCustomPlate = () => {
    switch (game.slug) {
      case 'pubg-mobile':
        return (
          <svg viewBox="0 0 400 300" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="pubgBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0A1628" />
                <stop offset="55%" stopColor="#16263D" />
                <stop offset="100%" stopColor="#090805" />
              </linearGradient>
            </defs>
            <rect width="400" height="300" fill="url(#pubgBg)" />
            <g stroke="#FFD13E" strokeOpacity="0.14" strokeWidth="1">
              <line x1="0" y1="60" x2="400" y2="60" />
              <line x1="0" y1="150" x2="400" y2="150" />
              <line x1="0" y1="240" x2="400" y2="240" />
              <line x1="100" y1="0" x2="100" y2="300" />
              <line x1="200" y1="0" x2="200" y2="300" />
              <line x1="300" y1="0" x2="300" y2="300" />
            </g>
            <circle cx="200" cy="135" r="76" fill="none" stroke="#FFD13E" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="6 6" />
            <circle cx="200" cy="135" r="46" fill="none" stroke="#FFD13E" strokeOpacity="0.65" strokeWidth="2" />
            <path d="M200 72 L200 94 M200 176 L200 198 M137 135 L159 135 M241 135 L263 135" stroke="#FFD13E" strokeWidth="2.5" />
            <polygon points="200,104 226,119 226,151 200,166 174,151 174,119" fill="#FFD13E" fillOpacity="0.14" stroke="#FFD13E" strokeWidth="2" />
            <text x="200" y="142" textAnchor="middle" fill="#FFD13E" fontFamily="Outfit, sans-serif" fontWeight="800" fontSize="22" letterSpacing="2">
              UC
            </text>
          </svg>
        );
      case 'blood-strike':
        return (
          <svg viewBox="0 0 400 300" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="bsBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1B0A12" />
                <stop offset="50%" stopColor="#0D1B2A" />
                <stop offset="100%" stopColor="#090805" />
              </linearGradient>
            </defs>
            <rect width="400" height="300" fill="url(#bsBg)" />
            <polygon points="0,300 180,0 245,0 65,300" fill="#5426A8" fillOpacity="0.22" />
            <polygon points="150,300 330,0 365,0 185,300" fill="#DC2626" fillOpacity="0.2" />
            <polygon points="200,72 258,132 200,192 142,132" fill="#0D1B2A" stroke="#FFD13E" strokeWidth="2.5" />
            <polygon points="200,90 240,132 200,174 160,132" fill="#FFD13E" fillOpacity="0.16" />
            <text x="200" y="139" textAnchor="middle" fill="#FFD13E" fontFamily="Outfit, sans-serif" fontWeight="800" fontSize="19" letterSpacing="2">
              GOLD
            </text>
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 400 300" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="codBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0A1628" />
                <stop offset="55%" stopColor="#1A1233" />
                <stop offset="100%" stopColor="#090805" />
              </linearGradient>
            </defs>
            <rect width="400" height="300" fill="url(#codBg)" />
            <path d="M50 220 L200 75 L350 220" fill="none" stroke="#5426A8" strokeOpacity="0.45" strokeWidth="24" />
            <path d="M95 220 L200 115 L305 220" fill="none" stroke="#FFD13E" strokeOpacity="0.85" strokeWidth="5" />
            <path d="M135 220 L200 155 L265 220" fill="none" stroke="#FFD13E" strokeOpacity="0.4" strokeWidth="3" />
            <text x="200" y="102" textAnchor="middle" fill="#FFD13E" fontFamily="Outfit, sans-serif" fontWeight="800" fontSize="22" letterSpacing="3">
              {game.currencyLabel.toUpperCase()}
            </text>
          </svg>
        );
    }
  };

  return (
    <div className={`relative overflow-hidden bg-[#0A1628] ${className}`}>
      {renderCustomPlate()}
      <div className="absolute inset-0 bg-gradient-to-t from-[#090805]/90 via-transparent to-transparent" />
    </div>
  );
};
