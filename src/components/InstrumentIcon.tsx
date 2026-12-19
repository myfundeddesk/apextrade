'use client';

import React from 'react';

interface InstrumentIconProps {
  symbol: string;
  category?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'h-5 w-5', pair: 'w-7 h-5', main: 'h-4 w-4 text-[7px]', sub: 'h-3.5 w-3.5 text-[6px]' },
  sm: { box: 'h-6 w-6', pair: 'w-8 h-6', main: 'h-5 w-5 text-[8px]', sub: 'h-4 w-4 text-[7px]' },
  md: { box: 'h-7 w-7', pair: 'w-9 h-7', main: 'h-6 w-6 text-[9px]', sub: 'h-5 w-5 text-[7.5px]' },
  lg: { box: 'h-9 w-9', pair: 'w-11 h-9', main: 'h-7 w-7 text-[10px]', sub: 'h-6 w-6 text-[8px]' },
};

function FlagCircle({ code, className }: { code: string; className: string }) {
  const c = code.toUpperCase();
  return (
    <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0 shadow-sm ring-1 ring-black/25`}>
      {c === 'US' && (
        <>
          <rect width="24" height="24" fill="#B22234" />
          <rect y="3.5" width="24" height="2.4" fill="#fff" />
          <rect y="8.2" width="24" height="2.4" fill="#fff" />
          <rect y="13" width="24" height="2.4" fill="#fff" />
          <rect y="17.8" width="24" height="2.4" fill="#fff" />
          <rect width="11.5" height="12.5" fill="#3C3B6E" />
          <circle cx="3.2" cy="3.5" r="0.8" fill="#fff" />
          <circle cx="6.2" cy="3.5" r="0.8" fill="#fff" />
          <circle cx="9.2" cy="3.5" r="0.8" fill="#fff" />
          <circle cx="4.7" cy="6.5" r="0.8" fill="#fff" />
          <circle cx="7.7" cy="6.5" r="0.8" fill="#fff" />
          <circle cx="3.2" cy="9.5" r="0.8" fill="#fff" />
          <circle cx="6.2" cy="9.5" r="0.8" fill="#fff" />
          <circle cx="9.2" cy="9.5" r="0.8" fill="#fff" />
        </>
      )}
      {c === 'EU' && (
        <>
          <rect width="24" height="24" fill="#003399" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={12 + Math.cos(rad) * 6.5}
                cy={12 + Math.sin(rad) * 6.5}
                r="1.15"
                fill="#FFCC00"
              />
            );
          })}
        </>
      )}
      {c === 'GB' && (
        <>
          <rect width="24" height="24" fill="#012169" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#fff" strokeWidth="4" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2" />
          <path d="M12 0V24M0 12H24" stroke="#fff" strokeWidth="6" />
          <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.5" />
        </>
      )}
      {c === 'JP' && (
        <>
          <rect width="24" height="24" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="5.5" fill="#BC002D" />
        </>
      )}
      {c === 'AU' && (
        <>
          <rect width="24" height="24" fill="#00008B" />
          <path d="M0 0L12 12M12 0L0 12" stroke="#fff" strokeWidth="2" />
          <path d="M6 0V12M0 6H12" stroke="#fff" strokeWidth="3" />
          <path d="M6 0V12M0 6H12" stroke="#FF0000" strokeWidth="1.6" />
          <circle cx="17.5" cy="7.5" r="1.3" fill="#fff" />
          <circle cx="19" cy="14" r="1.2" fill="#fff" />
          <circle cx="14.5" cy="17.5" r="1.5" fill="#fff" />
          <circle cx="7" cy="17.5" r="2" fill="#fff" />
        </>
      )}
      {c === 'NZ' && (
        <>
          <rect width="24" height="24" fill="#00247D" />
          <path d="M6 0V11M0 5.5H12" stroke="#fff" strokeWidth="2.8" />
          <path d="M6 0V11M0 5.5H12" stroke="#CC142B" strokeWidth="1.4" />
          <circle cx="17.5" cy="7" r="1.3" fill="#CC142B" stroke="#fff" strokeWidth="0.6" />
          <circle cx="19.5" cy="12.5" r="1.2" fill="#CC142B" stroke="#fff" strokeWidth="0.6" />
          <circle cx="16.5" cy="17.5" r="1.4" fill="#CC142B" stroke="#fff" strokeWidth="0.6" />
        </>
      )}
      {c === 'CA' && (
        <>
          <rect width="24" height="24" fill="#FF0000" />
          <rect x="6" width="12" height="24" fill="#FFFFFF" />
          <path d="M12 6.5L13.5 10.5L16 9.5L14.8 13H16.5L12.7 15.2L13 17.5H11L11.3 15.2L7.5 13H9.2L8 9.5L10.5 10.5Z" fill="#FF0000" />
        </>
      )}
      {c === 'CH' && (
        <>
          <rect width="24" height="24" fill="#D52B1E" />
          <rect x="10" y="5.5" width="4" height="13" fill="#FFFFFF" />
          <rect x="5.5" y="10" width="13" height="4" fill="#FFFFFF" />
        </>
      )}
      {c === 'DE' && (
        <>
          <rect width="24" height="8" fill="#111111" />
          <rect y="8" width="24" height="8" fill="#DD0000" />
          <rect y="16" width="24" height="8" fill="#FFCE00" />
        </>
      )}
      {!['US', 'EU', 'GB', 'JP', 'AU', 'NZ', 'CA', 'CH', 'DE'].includes(c) && (
        <>
          <rect width="24" height="24" fill="#3B82F6" />
          <text x="12" y="15.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">
            {c.slice(0, 2)}
          </text>
        </>
      )}
    </svg>
  );
}

const FOREX_FLAGS: Record<string, [string, string]> = {
  EURUSD: ['EU', 'US'],
  GBPUSD: ['GB', 'US'],
  USDJPY: ['US', 'JP'],
  AUDUSD: ['AU', 'US'],
  USDCAD: ['US', 'CA'],
  USDCHF: ['US', 'CH'],
  NZDUSD: ['NZ', 'US'],
  EURGBP: ['EU', 'GB'],
  EURJPY: ['EU', 'JP'],
  GBPJPY: ['GB', 'JP'],
};

const CRYPTO_STYLES: Record<string, { bg: string; glyph: React.ReactNode }> = {
  BTCUSD: {
    bg: 'bg-[#F7931A] text-white',
    glyph: <span className="font-black leading-none">₿</span>,
  },
  ETHUSD: {
    bg: 'bg-[#627EEA] text-white',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor">
        <path d="M12 2L5.8 12.2L12 15.8L18.2 12.2L12 2Z" opacity="0.95" />
        <path d="M5.8 13.6L12 22L18.2 13.6L12 17.2L5.8 13.6Z" opacity="0.75" />
      </svg>
    ),
  },
  SOLUSD: {
    bg: 'bg-gradient-to-br from-[#9945FF] to-[#14F195] text-white',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor">
        <path d="M5 7.5L7 5.5H19L17 7.5H5ZM5 13L7 11H19L17 13H5ZM7 18.5L5 16.5H17L19 18.5H7Z" />
      </svg>
    ),
  },
  BNBUSD: { bg: 'bg-[#F3BA2F] text-[#111]', glyph: <span className="font-black text-[9px]">BNB</span> },
  XRPUSD: { bg: 'bg-[#23292F] text-white ring-1 ring-white/20', glyph: <span className="font-black text-[9px]">XRP</span> },
  ADAUSD: { bg: 'bg-[#0033AD] text-white', glyph: <span className="font-black text-[9px]">ADA</span> },
  DOGEUSD: { bg: 'bg-[#C2A633] text-white', glyph: <span className="font-black">Ð</span> },
  LTCUSD: { bg: 'bg-[#345D9D] text-white', glyph: <span className="font-black">Ł</span> },
  AVAXUSD: { bg: 'bg-[#E84142] text-white', glyph: <span className="font-black text-[9px]">AV</span> },
  LINKUSD: { bg: 'bg-[#2A5ADA] text-white', glyph: <span className="font-black text-[9px]">⬡</span> },
  DOTUSD: { bg: 'bg-[#E6007A] text-white', glyph: <span className="font-black text-[9px]">●</span> },
};

const STOCK_INDEX_STYLES: Record<string, { bg: string; label: string; flag?: string }> = {
  US500: { bg: 'bg-[#1D4ED8] text-white', label: '500', flag: 'US' },
  USTEC: { bg: 'bg-[#0EA5E9] text-white', label: '100', flag: 'US' },
  US30: { bg: 'bg-[#2563EB] text-white', label: '30', flag: 'US' },
  UK100: { bg: 'bg-[#4F46E5] text-white', label: 'UK', flag: 'GB' },
  DE40: { bg: 'bg-[#CA8A04] text-black', label: 'DE', flag: 'DE' },
  AAPL: { bg: 'bg-[#18181B] text-white ring-1 ring-white/25', label: 'AA' },
  TSLA: { bg: 'bg-[#E31937] text-white', label: 'T' },
  NVDA: { bg: 'bg-[#76B900] text-black', label: 'NV' },
  MSFT: { bg: 'bg-[#00A4EF] text-white', label: 'MS' },
  AMZN: { bg: 'bg-[#FF9900] text-black', label: 'az' },
  META: { bg: 'bg-[#0668E1] text-white', label: '∞' },
  GOOGL: { bg: 'bg-[#4285F4] text-white', label: 'G' },
};

export function InstrumentIcon({
  symbol,
  category,
  size = 'md',
  className = '',
}: InstrumentIconProps) {
  const sym = (symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sz = SIZE_MAP[size];

  // 1. Forex dual overlapping country flags
  if (FOREX_FLAGS[sym]) {
    const [base, quote] = FOREX_FLAGS[sym];
    return (
      <span className={`relative inline-flex items-center shrink-0 ${sz.pair} ${className}`}>
        <FlagCircle code={base} className={`${sz.main} z-10`} />
        <FlagCircle code={quote} className={`${sz.sub} -ml-2`} />
      </span>
    );
  }

  // 2. Precious Metals (Gold & Silver)
  if (sym === 'XAUUSD' || sym === 'XAGUSD') {
    const isGold = sym === 'XAUUSD';
    return (
      <span className={`relative inline-flex items-center shrink-0 ${sz.pair} ${className}`}>
        <span
          className={`${sz.main} rounded-full z-10 flex items-center justify-center font-extrabold shadow-sm ring-1 ring-black/25 ${
            isGold
              ? 'bg-gradient-to-br from-[#E2C278] via-[#C2A773] to-[#8C713E] text-[#1A1408]'
              : 'bg-gradient-to-br from-[#F1F5F9] via-[#CBD5E1] to-[#64748B] text-[#0F172A]'
          }`}
        >
          {isGold ? 'Au' : 'Ag'}
        </span>
        <FlagCircle code="US" className={`${sz.sub} -ml-2`} />
      </span>
    );
  }

  // 3. Energies (WTI / Brent Oil)
  if (sym === 'USOIL' || sym === 'UKOIL' || category === 'ENERGIES') {
    return (
      <span className={`relative inline-flex items-center shrink-0 ${sz.pair} ${className}`}>
        <span className={`${sz.main} rounded-full z-10 bg-[#1E293B] text-[#F59E0B] ring-1 ring-amber-500/35 flex items-center justify-center`}>
          <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor">
            <path d="M12 2.5C12 2.5 5.5 10.2 5.5 15a6.5 6.5 0 0013 0c0-4.8-6.5-12.5-6.5-12.5z" />
          </svg>
        </span>
        <FlagCircle code={sym === 'UKOIL' ? 'GB' : 'US'} className={`${sz.sub} -ml-2`} />
      </span>
    );
  }

  // 4. Cryptocurrencies
  if (CRYPTO_STYLES[sym] || category === 'CRYPTO') {
    const preset = CRYPTO_STYLES[sym] || {
      bg: 'bg-[#F59E0B] text-black',
      glyph: <span className="font-black text-[9px]">{sym.slice(0, 2)}</span>,
    };
    return (
      <span className={`relative inline-flex items-center shrink-0 ${sz.pair} ${className}`}>
        <span className={`${sz.main} rounded-full z-10 flex items-center justify-center shadow-sm ring-1 ring-black/25 ${preset.bg}`}>
          {preset.glyph}
        </span>
        <FlagCircle code="US" className={`${sz.sub} -ml-2`} />
      </span>
    );
  }

  // 5. Indices & US Stocks
  if (STOCK_INDEX_STYLES[sym]) {
    const st = STOCK_INDEX_STYLES[sym];
    if (st.flag) {
      return (
        <span className={`relative inline-flex items-center shrink-0 ${sz.pair} ${className}`}>
          <span className={`${sz.main} rounded-full z-10 flex items-center justify-center font-extrabold shadow-sm ring-1 ring-black/25 ${st.bg}`}>
            {st.label}
          </span>
          <FlagCircle code={st.flag} className={`${sz.sub} -ml-2`} />
        </span>
      );
    }
    return (
      <span
        className={`${sz.box} rounded-full inline-flex items-center justify-center font-extrabold text-[10px] shrink-0 shadow-sm ${st.bg} ${className}`}
      >
        {st.label}
      </span>
    );
  }

  // Fallback
  return (
    <span
      className={`${sz.box} rounded-full inline-flex items-center justify-center font-bold text-[10px] shrink-0 bg-[#9A8050] text-white ${className}`}
    >
      {sym.slice(0, 2) || 'GT'}
    </span>
  );
}
