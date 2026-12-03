(window.BENCH = window.BENCH || []).push({
  id: 'city',
  title: 'Claims hub, one busy plate',
  stresses: 'one large plate, 14 objects of mixed kinds and heights in three rows, 16 arrows (forward, return, gate-bound, tether): routing, label placement, crowding, objects hiding each other',
  scene: () => {
    // Fictional claims hub, one made-up week.
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const plates = [{ id: 'hub', x: 0, y: 0, w: 42, d: 30, pal: 'ours', name: 'CLAIMS HUB', tip: tip('Claims hub', 'Example', 'Everything a claim touches between arriving and being paid.') }];
    const objs = [
      { id: 'mail', kind: 'msg', zone: 'hub', x: 1.5, y: 3, w: 3, d: 2, n: 3, pal: 'paper', label: 'Inbound mail', sub: '2,300 a day', tip: tip('Inbound mail', 'Example number', 'Emailed claim forms.') },
      { id: 'portal', kind: 'screen', zone: 'hub', x: 7.5, y: 3, w: 4, d: 1, h: 3, pal: 'exist', label: 'Claimant portal', sub: '5,100 sessions', tip: tip('Claimant portal', 'Example number', 'Where claimants file and track.') },
      { id: 'intake', zone: 'hub', x: 14, y: 2, w: 4.5, d: 3.5, h: 2.4, pal: 'fresh', label: 'Intake service', sub: '3,100 claims', tip: tip('Intake service', 'Example number', 'Turns every form into one claim record.') },
      { id: 'ocr', kind: 'chip', zone: 'hub', x: 22.5, y: 2.5, w: 4, d: 4, h: 0.8, pal: 'fresh', label: 'Document reader', sub: '9,800 pages', tip: tip('Document reader', 'Example number', 'A model that reads photos and PDFs.') },
      { id: 'score', kind: 'rack', zone: 'hub', x: 31, y: 2, w: 3.5, d: 3, h: 4, slots: 5, down: [3], pal: 'key', label: 'Scoring cluster', sub: '1 of 5 down', tip: tip('Scoring cluster', 'Example number', 'Five hosts; host 4 is down.') },
      { id: 'files', kind: 'docs', zone: 'hub', x: 2, y: 12, w: 3.5, d: 2.8, n: 5, pal: 'paper', label: 'Open files', sub: '1,940 open', tip: tip('Open files', 'Example number', 'Claims not yet decided.') },
      { id: 'triage', kind: 'decision', zone: 'hub', x: 8.5, y: 12, w: 4, d: 4, h: 2, pal: 'fresh', label: 'Triage', sub: '71% auto', tip: tip('Triage', 'Example number', '71% go straight to payout checks.') },
      { id: 'appr', kind: 'gate', zone: 'hub', x: 18, y: 10.5, w: 1.4, d: 5.6, h: 4.4, pal: 'gate', label: 'Payout approval', sub: 'over $2,000', tip: tip('Payout approval', 'Example number', 'A person signs off on large payouts.') },
      { id: 'ledger', kind: 'cyl', zone: 'hub', x: 25, y: 12, w: 4, d: 4, h: 3, pal: 'vendor', label: 'Payout ledger', sub: '$4.1M this week', tip: tip('Payout ledger', 'Example number', 'Every payout, one row each.') },
      { id: 'bars', kind: 'bars', zone: 'hub', x: 33, y: 13.5, d: 1.4, cell: 1.4, gap: 0.3, values: [310, 340, 295, 380, 360], h: 4, showValues: false, pal: 'blue', label: 'Claims per day', sub: 'Mon to Fri', tip: tip('Claims per day', 'Example number', 'Five weekdays, one bar each.') },
      { id: 'adj', kind: 'people', zone: 'hub', x: 3, y: 22, n: 3, size: 1.4, label: 'Adjusters', sub: '24 on shift', tip: tip('Adjusters', 'Example number', '24 on shift, 3 drawn.') },
      { id: 'queue', kind: 'queue', zone: 'hub', x: 10, y: 22, w: 4.5, d: 3, h: 1.2, pal: 'stale', label: 'Review queue', sub: '312 waiting', tip: tip('Review queue', 'Example number', 'Claims waiting for an adjuster.') },
      { id: 'sla', kind: 'dial', zone: 'hub', x: 18, y: 22, w: 3.6, d: 3.6, value: 0.82, valuePal: 'stale', label: 'Review SLA used', sub: '82%', tip: tip('Review SLA', 'Example number', '82% of the 48-hour window used.') },
      { id: 'paid', kind: 'units', zone: 'hub', x: 26, y: 21.5, cols: 10, cell: 0.8, gap: 0.2, h: 0.7, counts: [{ n: 34, pal: 'off' }, { n: 6, pal: 'loss' }], label: 'Paid, 40 samples', sub: '6 reversed', tip: tip('Paid claims', 'Example number', '1 block = 100 claims; 6 of 40 were reversed.') },
    ];
    const arrows = [
      { from: 'mail', to: 'intake', label: 'forms' },
      { from: 'portal', to: 'intake', label: 'filed' },
      { from: 'intake', to: 'ocr', label: 'pages' },
      { from: 'ocr', to: 'score', label: 'fields' },
      { from: 'intake', to: 'triage', label: 'claim' },
      { from: 'triage', to: 'files', label: 'open' },
      { from: 'triage', to: 'appr', label: '29% review', tone: 'stale' },
      { from: 'triage', to: 'queue', label: 'hold', lat: 0.3 },
      { from: 'queue', to: 'adj', label: 'assigned' },
      { from: 'adj', to: 'files', label: 'decide' },
      { from: 'appr', to: 'ledger', label: 'pay', tone: 'off' },
      { from: 'ledger', to: 'bars', label: 'daily' },
      { from: 'ledger', to: 'paid', label: 'paid', tone: 'off' },
      { from: 'score', to: 'ledger', label: 'risk hold', dash: true },
      { from: 'queue', to: 'sla', label: 'age' },
      { from: 'sla', to: 'adj', tether: true },
    ];
    return { plates, objs, arrows, steps: [] };
  },
  opts: { scale: 13 },
});
