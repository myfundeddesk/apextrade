export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ensureFeedStarted } = await import('@/lib/market/feed');
    const { startRiskWorker } = await import('@/lib/trading/engine');
    await ensureFeedStarted();
    startRiskWorker();
  }
}
