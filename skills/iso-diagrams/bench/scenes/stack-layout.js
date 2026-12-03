// The same platform as stack.js, written with no coordinates at all: the engine places the slabs, the users' row,
// what stands in the strip of each lower slab, the pin on a filled dot, and every line.
// Stresses the stack layout and the between-floors router.
(window.BENCH = window.BENCH || []).push({
  id: 'stack-layout',
  title: 'A platform as a stack, placed by the engine',
  stresses: 'slabs under one another, a row of users, things in the strip that shows, a pin on a filled dot, lines routed between floors',
  scene: () => ({
    plates: [
      { id: 'plat', pal: 'ours', edgeName: 'Acme platform' },
      { id: 'access', under: 'plat', pal: 'gh', edgeName: 'Access rules', texture: { kind: 'dots', on: 0.18, pal: 'gate' } },
      { id: 'data', under: 'access', pal: 'gh', edgeName: 'Data', texture: { kind: 'grid', pal: 'exist' } },
      { id: 'u-app', float: true, above: 'plat', pal: 'gh' },
      { id: 'u-con', float: true, above: 'plat', pal: 'gh' },
      { id: 'u-agt', float: true, above: 'plat', pal: 'gh' },
    ],
    objs: [
      { id: 'app', kind: 'screen', zone: 'u-app', w: 3.4, d: 0.9, h: 2.6, pal: 'fresh', label: '' },
      { id: 'con', kind: 'screen', zone: 'u-con', w: 3.4, d: 0.9, h: 2.6, pal: 'exist', label: '' },
      { id: 'agt', kind: 'chip', zone: 'u-agt', w: 3.2, d: 3.2, h: 0.7, pal: 'fresh', label: '' },
      { id: 'api', zone: 'plat', col: 0, w: 4.4, d: 4.4, h: 2.4, pal: 'fresh', label: 'Scheduling API', sub: '1,200 bookings a week' },
      { id: 'check', kind: 'gate', zone: 'plat', col: 1, w: 1.5, d: 5.6, h: 4.2, pal: 'gate', label: 'Eligibility check', sub: 'the control' },
      { id: 'store', kind: 'cyl', zone: 'plat', col: 2, w: 3.6, d: 3.6, h: 2.8, pal: 'exist', label: 'Booking store', sub: '1.3M rows' },
      { id: 'rules', kind: 'sheet', zone: 'plat', row: 1, col: 0, w: 4.2, d: 3.2, flag: [2], label: 'Eligibility rules', sub: '31 rows, 1 flagged' },
      { id: 'failed', kind: 'docs', zone: 'plat', row: 1, col: 2, w: 3, d: 2.4, n: 4, pal: 'gate', label: 'Failed bookings', sub: '49 a week' },
      { id: 'k-access', kind: 'pin', zone: 'access', pal: 'gate', label: 'Some rules have no owner', sub: 'filled dot = a rule nobody owns' },
      { id: 'src', kind: 'units', zone: 'data', cols: 12, cell: 0.78, gap: 0.22, h: 0.7, counts: [{ n: 19, pal: 'off' }, { n: 5, pal: 'stale' }], label: '24 tables', sub: '5 stale, the yellow ones' },
    ],
    arrows: [
      { from: 'app', to: 'api', label: 'HTTPS' },
      { from: 'con', to: 'api', label: 'REST' },
      { from: 'agt', to: 'api', label: 'MCP' },
      { from: 'api', to: 'check', label: 'book' },
      { from: 'check', to: 'store', label: 'write visit' },
      { from: 'rules', to: 'check', dash: true, label: 'reads', toSide: 'y+' },
      { from: 'check', to: 'failed', red: true, label: 'insurance inactive' },
    ],
    index: [{ label: 'Patient app', to: 'app' }, { label: 'Staff console', to: 'con' }, { label: 'Ops agent', to: 'agt' }],
    layout: { gap: 4.4, rowGap: 5 }, // a little more room between the things on the platform, for a name on each short line
    steps: [],
  }),
  opts: { scale: 16 },
});
