// A platform as a stack of layers: users floating above, the platform, an access-rules slab and a data slab.
// Stresses the physics: lines that change level, things under a slab, slab-on-slab shadows, edge names, a card and a pointing row.
(function () {
const R = {
  make() {
    const TH = 0.9;                                   // slab thickness for the three stacked layers
    const Zd = 0, Za = 5.8, Zp = 11.6, Zc = 18.5;     // data, access rules, platform, the floating users
    const Td = Zd + TH, Ta = Za + TH, Tp = Zp + TH, Tc = Zc + 0.6; // the top of each
    const F = Tp + 0.1, C = Tc + 0.1;                 // the height a floor line runs at on the platform and on a user plate
    const plates = [
      { id: 'data', x: 0, y: 0, z: Zd, w: 22, d: 18, thick: TH, pal: 'gh', edgeName: 'Data', texture: { kind: 'grid', pal: 'exist' }, drops: false },
      { id: 'access', x: 0, y: 0, z: Za, w: 22, d: 18, thick: TH, pal: 'gh', edgeName: 'Access rules', texture: { kind: 'dots', on: 0.18, pal: 'gate' }, drops: false },
      { id: 'plat', x: 0, y: 0, z: Zp, w: 22, d: 18, thick: TH, pal: 'ours', edgeName: 'Acme platform', drops: false },
      { id: 'c-app', x: -17.5, y: 2.2, z: Zc, w: 5.4, d: 5.4, pal: 'gh', drops: false },
      { id: 'c-con', x: -9, y: -9, z: Zc, w: 5.4, d: 5.4, pal: 'gh', drops: false },
      { id: 'c-agt', x: 3, y: -13.5, z: Zc, w: 5.4, d: 5.4, pal: 'gh', drops: false },
    ];
    const objs = [
      // who uses it
      { id: 'app', kind: 'screen', x: -16.5, y: 4.2, z: Tc, w: 3.4, d: 0.9, h: 2.6, pal: 'fresh', label: '' },
      { id: 'con', kind: 'screen', x: -8, y: -6.9, z: Tc, w: 3.4, d: 0.9, h: 2.6, pal: 'exist', label: '' },
      { id: 'agt', kind: 'chip', x: 4.1, y: -12.4, z: Tc, w: 3.2, d: 3.2, h: 0.7, pal: 'fresh', label: '' },
      // the platform
      { id: 'api', x: 2.2, y: 2.4, z: Tp, w: 4.4, d: 4.4, h: 2.4, pal: 'fresh', label: 'Scheduling API', sub: '1,200 bookings a week', lab: [-96, 34] },
      { id: 'check', kind: 'gate', x: 11.2, y: 1.8, z: Tp, w: 1.5, d: 5.6, h: 4.2, pal: 'gate', label: '',
        card: { title: 'Eligibility check', tag: 'The control', at: [176, -168], from: [18, -4], rows: [['Checked a week', '1,200'], ['Fail rate', '4.1%', 'warn'], ['Insurer API', 'up', 'ok'], ['Fallback', 'none', 'bad'], ['Owner', 'Platform']] } },
      { id: 'store', kind: 'cyl', x: 16.4, y: 2.8, z: Tp, w: 3.6, d: 3.6, h: 2.8, pal: 'exist', label: 'Booking store', sub: '1.3M rows', lab: [86, 30] },
      { id: 'rules', kind: 'sheet', x: 2.4, y: 11.4, z: Tp, w: 4.2, d: 3.2, flag: [2], label: 'Eligibility rules', sub: '31 rows, 1 flagged', lab: [-96, -8] },
      { id: 'failed', kind: 'docs', x: 13.6, y: 11.6, z: Tp, w: 3, d: 2.4, n: 4, pal: 'gate', label: 'Failed bookings', sub: '49 a week', lab: [96, 40] },
      // notes that hang from a point on a lower slab
      { id: 'k-access', kind: 'pin', x: 20.85, y: 7.2, z: Ta, pal: 'gate', label: '54 of 300 have no owner', sub: 'filled dot = a rule nobody owns', lab: [150, 44] },
      // the data slab: one block per table, on the floor grid, inside the strip that shows
      { id: 'src', kind: 'units', x: 1.01, y: 14.01, z: Td, cols: 12, cell: 0.78, gap: 0.22, h: 0.7, counts: [{ n: 19, pal: 'off' }, { n: 5, pal: 'stale' }], label: '24 tables', sub: '5 stale, the yellow ones', lab: [330, 132] },
    ];
    const arrows = [
      // users to the API: off the user plate, straight down, then along the floor
      { from: 'app', to: 'api', label: 'HTTPS', p: [[-13.1, 4.6, C], [-11.6, 4.6, C], [-11.6, 4.6, F], [2.2, 4.6, F]] },
      { from: 'con', to: 'api', label: 'REST', p: [[-4.6, -6.45, C], [-3.1, -6.45, C], [-3.1, -6.45, F], [3.0, -6.45, F], [3.0, 2.4, F]] },
      { from: 'agt', to: 'api', label: 'MCP', p: [[4.6, -9.2, C], [4.6, -7.6, C], [4.6, -7.6, F], [4.6, 2.4, F]] },
      // on the platform floor
      { from: 'api', to: 'check', p: [[6.6, 4.6, F], [11.2, 4.6, F]], label: 'book', dx: 8, dy: 18 },
      { from: 'check', to: 'store', p: [[12.7, 4.6, F], [16.4, 4.6, F]], label: 'write visit', dy: -15 },
      { from: 'rules', to: 'check', p: [[6.6, 13.0, F], [9.4, 13.0, F], [9.4, 7.05, F], [11.2, 7.05, F]], dash: true, label: 'reads', dx: -30, dy: 4 },
      { from: 'check', to: 'failed', p: [[11.95, 7.4, F], [11.95, 12.8, F], [13.6, 12.8, F]], red: true, label: 'insurance inactive', dx: 66, dy: -8 },
    ];
    const index = [{ label: 'Patient app', to: 'app' }, { label: 'Staff console', to: 'con' }, { label: 'Ops agent', to: 'agt' }];
    return { plates, objs, arrows, index, steps: [] };
  },
  // their register through our palette option: structure becomes white with an ink hairline. The marks that carry
  // a state keep their colour (the control, stale, healthy), because a key that says "filled" has to stay true.
  mono() {
    const W = { t: '#FFFFFF', l: '#F4F1FD', r: '#E9E4FA', s: '#18212A' }, names = ['fresh', 'exist', 'vendor', 'key', 'paper', 'loss', 'main', 'blue', 'teal', 'plum', 'slate'];
    const palettes = Object.fromEntries(names.map(n => [n, W]));
    const slab = { t: '#FBFAFF', l: '#F1EEFC', r: '#E6E1F8', s: '#18212A', dash: '' };
    return { palettes, plateStyles: { gh: slab, ours: slab } };
  },
};

(window.BENCH = window.BENCH || []).push({ id: 'stack', title: 'A platform as a stack of layers', stresses: 'lines that change level, objects under a slab, slab-on-slab shadows, edge names, a pinned card and a pointing row', scene: () => R.make(), opts: { scale: 16 } });
})();
