(window.BENCH = window.BENCH || []).push({
  id: 'ribbon',
  title: 'Claims pipeline as a ribbon',
  stresses: 'seven plates placed by hand in a ribbon (alternating axes), 20 parts, sqrt heights, short band arrows across shared edges, six cross-cutting slabs below',
  scene: () => {
    const hgt = (lines) => Math.round(Math.max(1.2, Math.sqrt(lines) / 18) * 10) / 10; // same square-root scale as the 20-part map, drawn lower so slabs behind stay visible
    const fmt = (n) => n.toLocaleString('en-US');
    const ST = { wrong: ['gate', 'bad'], suspect: ['key', 'warn'], unproven: ['stale', 'wait'], evidence: ['off', 'ok'] };
  
    const stages = [
      { n: 1, name: '1 INTAKE, ROUTING', parts: [['door', 'Intake switch', 'box', 'wrong', 'ops', 3544, true], ['elig', 'Coverage lookup', 'box', 'unproven', 'ops', 763, false]] },
      { n: 2, name: '2 VERIFY, HISTORY', parts: [['ident', 'Member check', 'box', 'unproven', 'ops', 765, false], ['recs', 'Policy history', 'box', 'unproven', 'ops', 6220, false]] },
      { n: 3, name: '3 CLAIM FORM', parts: [['chatui', 'Form screens', 'screen', 'wrong', 'core', 4443, false], ['turn', 'Form step engine', 'box', 'wrong', 'core', 10723, true], ['qset', 'Question set', 'rules', 'suspect', 'core', 7581, false], ['read', 'Document readers', 'chip', 'wrong', 'core', 5337, true]] },
      { n: 4, name: '4 SUBMISSION', parts: [['req', 'Claim record', 'box', 'wrong', 'ops', 3555, false]] },
      { n: 5, name: '5 ADJUDICATION', parts: [['rev', 'Adjuster desk', 'screen', 'wrong', 'open', 8958, true], ['dec', 'Decision and payout', 'box', 'unproven', 'ops', 5130, true]] },
      { n: 6, name: '6 PAYMENT, FOLLOW-UP', parts: [['send', 'Payment release', 'box', 'unproven', 'ops', 664, false], ['after', 'Claimant follow-up', 'screen', 'wrong', 'core', 3298, true]] },
      { n: 7, name: '7 REPORTING', parts: [['meas', 'Reporting', 'box', 'unproven', 'open', 568, false]] },
    ];
    const PW = 14, K = PW + 2.6, plates = [], objs = [], hops = [];
    stages.forEach((s, i) => {
      const up = i % 2 === 0, j = Math.floor(i / 2), cx = (up ? j : j + 1) * K, cy = -j * K;
      plates.push({ id: 'st' + s.n, x: cx, y: cy, z: 0, w: PW, d: PW, pal: 'gh', name: s.name });
      // tall things go to the back of their slab, so nothing hides what stands in front of it
      const slots = s.parts.length === 1 ? [[4.75, 4.2]] : s.parts.length === 2 ? [[1.6, 2.0], [7.9, 6.4]] : [[1.5, 1.2], [7.9, 1.2], [1.5, 7.6], [7.6, 7.2]];
      s.parts.sort((a, b) => (b[2] === 'rules' ? -1 : b[5]) - (a[2] === 'rules' ? -1 : a[5]));
      if (i < stages.length - 1) hops.push(up ? [[cx + PW - 1.1, cy + PW * 0.72, 0.6], [cx + K + 1.1, cy + PW * 0.72, 0.6]] : [[cx + PW * 0.28, cy + 1.1, 0.6], [cx + PW * 0.28, cy - K + PW - 1.1, 0.6]]);
      s.parts.forEach(([id, label, kind, state, owner, lines, tangled], q) => {
        const [pal, mark] = ST[state], h = hgt(lines), [sx, sy] = slots[q];
        const o = { id, pal, mark, label, sub: fmt(lines) + ' lines', x: cx + sx, y: cy + sy };
        if (tangled) o.hatch = true;
        if (kind === 'screen') Object.assign(o, { kind: 'screen', w: 4.5, d: 1, h, y: cy + sy + 1.8 });
        else if (kind === 'chip') Object.assign(o, { kind: 'chip', w: 4.5, d: 4.5, h });
        else if (kind === 'rules') Object.assign(o, { kind: 'units', cols: 15, cell: 0.25, gap: 0.05, h: 0.3, counts: [{ n: 62, pal: 'gate' }, { n: 165, pal: 'paper' }], pal: 'paper', sub: '227 rules · 62 with no source' });
        else Object.assign(o, { kind: 'box', w: 4.5, d: 4.5, h });
        objs.push(o);
      });
    });
    // six things that apply to every stage: a row of small slabs under the ribbon
    const cross = [
      ['p-state', 'Per-region settings', 'wrong', '328 of 425 files'], ['p-crisis', 'Fraud handling', 'wrong', '61 files, 8 parts'], ['p-cons', 'Notice text', 'unproven', '1,360 lines'],
      ['p-alerts', 'Alerts', 'unproven', 'no code of its own'], ['p-sim', 'Tests, simulated claims', 'evidence', '4,884 lines'], ['p-land', 'Release merging', 'wrong', '1,117 lines'],
    ];
    const CW = 6.4, CS = 9.6, bx = 31.5, by = 22.5;
    cross.forEach(([id, label, state, sub], q) => {
      const [pal, mark] = ST[state], x = bx + q * CS, y = by - q * CS;
      plates.push({ id: 'cp-' + id, x, y, z: 0, w: CW, d: CW, pal: 'prod' });
      objs.push({ id, kind: 'box', x: x + 1.2, y: y + 1.2, w: 4, d: 4, h: 0.9, pal, mark, label, sub, below: true });
    });
    // one short band across each shared edge: the flow goes slab to slab, so the parts need no arrows of their own
    const first = stages.map(s => s.parts[0][0]);
    const arrows = hops.map((p, i) => ({ from: first[i], to: first[i + 1], p, w: 7, clip: false, tone: 'fresh' }));
    const steps = stages.map((s, i) => ({ hot: s.parts.map(p => p[0]), go: [], t: (i + 1) + '. ' + s.name.slice(2) }));
    const scene = { plates, objs, arrows, steps };
    return scene;
  },
  opts: { scale: 11, badges: false },
});
