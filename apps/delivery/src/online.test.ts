import { applyOnlineChange } from './online';

function deps(result: string) {
  const calls: string[] = [];
  return {
    calls,
    d: {
      setOnline: (v: boolean) => { calls.push(`set:${v}`); },
      enableAlerts: async () => { calls.push('alerts'); },
      save: async (v: boolean) => { calls.push(`save:${v}`); return result; },
    },
  };
}

describe('applyOnlineChange (#253)', () => {
  it('going online switches at once, asks for trip alerts, then saves', async () => {
    const { calls, d } = deps('ok');
    await expect(applyOnlineChange(true, d)).resolves.toBe(true);
    expect(calls).toEqual(['set:true', 'alerts', 'save:true']);
  });

  it('going offline does not ask for alerts', async () => {
    const { calls, d } = deps('ok');
    await applyOnlineChange(false, d);
    expect(calls).toEqual(['set:false', 'save:false']);
  });

  it('puts the switch back when the server refuses', async () => {
    const { calls, d } = deps('error');
    await expect(applyOnlineChange(true, d)).resolves.toBe(false);
    expect(calls.at(-1)).toBe('set:false');
  });

  it('keeps the change when it is queued offline', async () => {
    const { calls, d } = deps('queued');
    await expect(applyOnlineChange(true, d)).resolves.toBe(true);
    expect(calls).not.toContain('set:false');
  });
});
