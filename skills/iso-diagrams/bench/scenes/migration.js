// Both entries draw the same scene; opts.state picks before or after.
const migrationScene = () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    // five jobs, each drawn twice in the same row: on the old server (o) and on the managed service (n)
    const JOBS = [
      { k: 1, name: 'Daily revenue', at: 'Moved Oct 24', end: 'moved', note: 'Runs at 05:00. Moved and checked; the cron line is deleted.' },
      { k: 2, name: 'Weekly churn', at: 'Moved Nov 3', end: 'moved', note: 'Mondays 06:00. Two weeks in shadow mode with identical output, then cut over.' },
      { k: 3, name: 'Ops handoff', at: 'Moved Nov 7', end: 'moved', note: 'Weekdays 07:30. The simplest of the five.' },
      { k: 4, name: 'Invoice export', at: 'Shadow mode', end: 'shadow', note: 'Runs on both servers since Nov 10. Output differs on 2 of 5 nights (rounding), so it is not cut over yet.' },
      { k: 5, name: 'Partner usage', at: 'Not started', end: 'todo', note: 'Calls a partner API from a fixed IP. Needs an allow-list request first, and that request has no owner yet.' },
    ];
    const oldObj = (j) => ({
      id: 'o' + j.k, zone: 'old', row: j.k - 1, w: 4, d: 2.2, h: 1.6, pal: 'exist', label: j.name,
      states: j.end === 'moved' ? { after: { faded: true } } : {},
      ...(j.k === 5 ? { signal: { code: 'NOV 30', text: 'server shuts down', tone: 'red', h: 3.5 } } : {}),
      tip: tip(j.name + ' on cron', j.end === 'moved' ? 'Retired' : 'Still running', j.end === 'moved' ? 'The cron line was deleted when the job moved.' : 'Still runs from the old server, which shuts down Nov 30.'),
    });
    const newObj = (j) => ({
      id: 'n' + j.k, zone: 'new', row: j.k - 1, w: 4, d: 2.2, h: 1.6, pal: 'fresh', fill: 0, faded: true, label: j.name,
      states: { after: j.end === 'moved' ? { faded: false, fill: 1, mark: 'ok' } : j.end === 'shadow' ? { faded: false, hatch: true, fill: 0.5, sub: 'shadow' } : { sub: 'not started' } },
      tip: tip(j.name + ' on workflows', j.at, j.note),
    });
    const scene = {
      layout: { rowGap: 4.5, plateGap: 6 },
      plates: [
        { id: 'old', pal: 'gh', name: 'OLD CRON SERVER', tip: tip('Old cron server', 'Existing', 'One VM, five crontab lines, no run history or retries. Retires Nov 30.') },
        { id: 'new', pal: 'ours', name: 'MANAGED WORKFLOWS', tip: tip('Managed workflows', 'Vendor service', 'A hosted workflow service with retries, run history and alerts to the job owner.') },
      ],
      objs: [...JOBS.map(oldObj), ...JOBS.map(newObj)],
      // one straight arrow per row: where each job is moving to
      arrows: JOBS.map((j) => ({ from: 'o' + j.k, to: 'n' + j.k, dash: true, states: j.end === 'moved' ? { after: { dash: false } } : {} })),
      steps: [
        { hot: ['o2'], t: '1. Until Nov 3 the weekly churn report ran from one crontab line on the old server, Mondays at 06:00.' },
        { hot: ['o2', 'n2'], go: ['o2>n2'], t: '2. It was rebuilt as a workflow and ran on both servers for two weeks. The output matched each Monday.' },
        { hot: ['n2'], t: '3. Nov 3: the cron line was deleted. A failed run now retries and alerts its owner, Dana.' },
        { hot: ['n1', 'n3'], t: '4. Daily revenue and Ops handoff followed. Three of five jobs are off the cron server.' },
        { hot: ['o4', 'n4'], go: ['o4>n4'], t: '5. Invoice export is still in shadow mode: its output differs on 2 of 5 nights.' },
        { hot: ['o5', 'n5'], t: '6. Partner usage has not started and still depends on the server that shuts down Nov 30.' },
      ],
    };
  return scene;
};
(window.BENCH = window.BENCH || []).push(
  { id: 'migration-before', title: 'Migration, before', stresses: 'one scene in two states: before state, five jobs on the old server, faded and empty twins', scene: migrationScene, opts: { scale: 15, state: 'before' } },
  { id: 'migration-after', title: 'Migration, now', stresses: 'one scene in two states: fill, hatch, mark, faded twins and a signal in the after state', scene: migrationScene, opts: { scale: 15, state: 'after' } },
);
