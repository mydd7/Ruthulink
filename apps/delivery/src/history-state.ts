/** #490: are the driver's past trips actually known yet? Demo mode (seeded
 *  store), orders already loaded, or the first live fetch has settled.
 *  While that fetch is loading or has errored with nothing known, History
 *  must not claim "No trips right now" or ₹0 earned — the skeleton /
 *  error+Retry speaks instead. */
export function historyKnown(opts: {
  demoMode: boolean; knownOrders: number; isLoading: boolean; isError: boolean;
}): boolean {
  return opts.demoMode || opts.knownOrders > 0 || (!opts.isLoading && !opts.isError);
}

export function showHistoryEmpty(opts: {
  demoMode: boolean; knownOrders: number; isLoading: boolean; isError: boolean;
  pastCount: number;
}): boolean {
  return opts.pastCount === 0 && historyKnown(opts);
}
