// Instrument catalogue used by the seed script. Admins can edit instruments in the database afterwards.
// Prices come from real public sources:
//   BINANCE — live order book (bookTicker) for crypto and PAXG (gold-backed token, used for XAUUSD).
//   YAHOO   — Yahoo Finance chart API for forex, silver, oil, indices and US stocks (last price; markets
//             that are closed are detected from quote age and cannot be traded).
export interface InstrumentSeed {
  symbol: string;
  name: string;
  category: 'FOREX' | 'METALS' | 'CRYPTO' | 'INDICES' | 'STOCKS' | 'ENERGIES';
  source: 'BINANCE' | 'YAHOO';
  sourceSymbol: string;
  baseCurrency: string;
  quoteCurrency: string;
  digits: number;
  contractSize: number;
  minLot: number;
  maxLot: number;
  lotStep: number;
  baseSpread: number;
  tradingHours: string;
}

const FX_HOURS = 'Mon 00:05 – Fri 23:55 (server time, UTC)';
const US_HOURS = 'Mon – Fri 14:30 – 21:00 UTC (US market hours)';
const CRYPTO_HOURS = '24/7';

export const INSTRUMENTS: InstrumentSeed[] = [
  // Forex
  { symbol: 'EURUSD', name: 'Euro vs US Dollar', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'EURUSD=X', baseCurrency: 'EUR', quoteCurrency: 'USD', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.0001, tradingHours: FX_HOURS },
  { symbol: 'GBPUSD', name: 'British Pound vs US Dollar', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'GBPUSD=X', baseCurrency: 'GBP', quoteCurrency: 'USD', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00012, tradingHours: FX_HOURS },
  { symbol: 'USDJPY', name: 'US Dollar vs Japanese Yen', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'USDJPY=X', baseCurrency: 'USD', quoteCurrency: 'JPY', digits: 3, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.012, tradingHours: FX_HOURS },
  { symbol: 'AUDUSD', name: 'Australian Dollar vs US Dollar', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'AUDUSD=X', baseCurrency: 'AUD', quoteCurrency: 'USD', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00012, tradingHours: FX_HOURS },
  { symbol: 'USDCAD', name: 'US Dollar vs Canadian Dollar', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'USDCAD=X', baseCurrency: 'USD', quoteCurrency: 'CAD', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00015, tradingHours: FX_HOURS },
  { symbol: 'USDCHF', name: 'US Dollar vs Swiss Franc', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'USDCHF=X', baseCurrency: 'USD', quoteCurrency: 'CHF', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00015, tradingHours: FX_HOURS },
  { symbol: 'NZDUSD', name: 'New Zealand Dollar vs US Dollar', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'NZDUSD=X', baseCurrency: 'NZD', quoteCurrency: 'USD', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00018, tradingHours: FX_HOURS },
  { symbol: 'EURGBP', name: 'Euro vs British Pound', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'EURGBP=X', baseCurrency: 'EUR', quoteCurrency: 'GBP', digits: 5, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.00015, tradingHours: FX_HOURS },
  { symbol: 'EURJPY', name: 'Euro vs Japanese Yen', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'EURJPY=X', baseCurrency: 'EUR', quoteCurrency: 'JPY', digits: 3, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.018, tradingHours: FX_HOURS },
  { symbol: 'GBPJPY', name: 'British Pound vs Japanese Yen', category: 'FOREX', source: 'YAHOO', sourceSymbol: 'GBPJPY=X', baseCurrency: 'GBP', quoteCurrency: 'JPY', digits: 3, contractSize: 100000, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 0.025, tradingHours: FX_HOURS },

  // Metals & energies
  { symbol: 'XAUUSD', name: 'Gold vs US Dollar', category: 'METALS', source: 'BINANCE', sourceSymbol: 'PAXGUSDT', baseCurrency: 'XAU', quoteCurrency: 'USD', digits: 2, contractSize: 100, minLot: 0.01, maxLot: 100, lotStep: 0.01, baseSpread: 0.2, tradingHours: CRYPTO_HOURS + ' (priced from PAXG/USDT)' },
  { symbol: 'XAGUSD', name: 'Silver vs US Dollar', category: 'METALS', source: 'YAHOO', sourceSymbol: 'SI=F', baseCurrency: 'XAG', quoteCurrency: 'USD', digits: 3, contractSize: 5000, minLot: 0.01, maxLot: 50, lotStep: 0.01, baseSpread: 0.025, tradingHours: 'Mon – Fri, futures session' },
  { symbol: 'USOIL', name: 'US Crude Oil (WTI)', category: 'ENERGIES', source: 'YAHOO', sourceSymbol: 'CL=F', baseCurrency: 'OIL', quoteCurrency: 'USD', digits: 2, contractSize: 1000, minLot: 0.01, maxLot: 50, lotStep: 0.01, baseSpread: 0.04, tradingHours: 'Mon – Fri, futures session' },

  // Indices
  { symbol: 'US500', name: 'US S&P 500 Index', category: 'INDICES', source: 'YAHOO', sourceSymbol: '^GSPC', baseCurrency: 'US500', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.1, maxLot: 500, lotStep: 0.1, baseSpread: 0.6, tradingHours: US_HOURS },
  { symbol: 'USTEC', name: 'US Tech 100 Index', category: 'INDICES', source: 'YAHOO', sourceSymbol: '^NDX', baseCurrency: 'USTEC', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.1, maxLot: 500, lotStep: 0.1, baseSpread: 1.5, tradingHours: US_HOURS },
  { symbol: 'US30', name: 'US Wall Street 30 Index', category: 'INDICES', source: 'YAHOO', sourceSymbol: '^DJI', baseCurrency: 'US30', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.1, maxLot: 500, lotStep: 0.1, baseSpread: 2.5, tradingHours: US_HOURS },

  // Stocks
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'AAPL', baseCurrency: 'AAPL', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.06, tradingHours: US_HOURS },
  { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'MSFT', baseCurrency: 'MSFT', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.08, tradingHours: US_HOURS },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'NVDA', baseCurrency: 'NVDA', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.05, tradingHours: US_HOURS },
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'TSLA', baseCurrency: 'TSLA', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.1, tradingHours: US_HOURS },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'AMZN', baseCurrency: 'AMZN', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.07, tradingHours: US_HOURS },
  { symbol: 'META', name: 'Meta Platforms Inc.', category: 'STOCKS', source: 'YAHOO', sourceSymbol: 'META', baseCurrency: 'META', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 1, maxLot: 1000, lotStep: 1, baseSpread: 0.12, tradingHours: US_HOURS },

  // Crypto
  { symbol: 'BTCUSD', name: 'Bitcoin vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'BTCUSDT', baseCurrency: 'BTC', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.01, maxLot: 20, lotStep: 0.01, baseSpread: 12, tradingHours: CRYPTO_HOURS },
  { symbol: 'ETHUSD', name: 'Ethereum vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'ETHUSDT', baseCurrency: 'ETH', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.01, maxLot: 200, lotStep: 0.01, baseSpread: 1.2, tradingHours: CRYPTO_HOURS },
  { symbol: 'SOLUSD', name: 'Solana vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'SOLUSDT', baseCurrency: 'SOL', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.1, maxLot: 5000, lotStep: 0.1, baseSpread: 0.08, tradingHours: CRYPTO_HOURS },
  { symbol: 'XRPUSD', name: 'Ripple vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'XRPUSDT', baseCurrency: 'XRP', quoteCurrency: 'USD', digits: 4, contractSize: 100, minLot: 1, maxLot: 10000, lotStep: 1, baseSpread: 0.0012, tradingHours: CRYPTO_HOURS },
  { symbol: 'BNBUSD', name: 'BNB vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'BNBUSDT', baseCurrency: 'BNB', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.01, maxLot: 1000, lotStep: 0.01, baseSpread: 0.5, tradingHours: CRYPTO_HOURS },
  { symbol: 'DOGEUSD', name: 'Dogecoin vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'DOGEUSDT', baseCurrency: 'DOGE', quoteCurrency: 'USD', digits: 5, contractSize: 1000, minLot: 1, maxLot: 10000, lotStep: 1, baseSpread: 0.0001, tradingHours: CRYPTO_HOURS },
  { symbol: 'ADAUSD', name: 'Cardano vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'ADAUSDT', baseCurrency: 'ADA', quoteCurrency: 'USD', digits: 4, contractSize: 100, minLot: 1, maxLot: 10000, lotStep: 1, baseSpread: 0.0006, tradingHours: CRYPTO_HOURS },
  { symbol: 'LTCUSD', name: 'Litecoin vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'LTCUSDT', baseCurrency: 'LTC', quoteCurrency: 'USD', digits: 2, contractSize: 1, minLot: 0.1, maxLot: 5000, lotStep: 0.1, baseSpread: 0.08, tradingHours: CRYPTO_HOURS },
  { symbol: 'LINKUSD', name: 'Chainlink vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'LINKUSDT', baseCurrency: 'LINK', quoteCurrency: 'USD', digits: 3, contractSize: 1, minLot: 1, maxLot: 10000, lotStep: 1, baseSpread: 0.02, tradingHours: CRYPTO_HOURS },
  { symbol: 'AVAXUSD', name: 'Avalanche vs US Dollar', category: 'CRYPTO', source: 'BINANCE', sourceSymbol: 'AVAXUSDT', baseCurrency: 'AVAX', quoteCurrency: 'USD', digits: 3, contractSize: 1, minLot: 1, maxLot: 10000, lotStep: 1, baseSpread: 0.02, tradingHours: CRYPTO_HOURS },
];
