// Shop Stock refresh states (#528). Once rows are on screen, a failed
// refetch must not replace/confuse them with a full error: the owner
// needs to know the quantities/prices shown may be stale, while still
// being able to read and edit them. Full error only when nothing loaded.
export type StockLoadState = 'loading' | 'error' | 'stale' | 'ready';

export function stockLoadState(input: {
  demo: boolean;
  isLoading: boolean;
  isError: boolean;
  rowCount: number;
}): StockLoadState {
  if (input.demo) return 'ready';
  if (input.rowCount > 0) return input.isError ? 'stale' : 'ready';
  if (input.isLoading) return 'loading';
  if (input.isError) return 'error';
  return 'ready';
}
