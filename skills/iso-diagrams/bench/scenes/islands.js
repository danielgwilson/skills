(window.BENCH = window.BENCH || []).push({
  id: 'islands',
  title: 'Claims core with five outside parties',
  stresses: 'one core plate and five small plates around it, each joined to the core by an arrow: long cross-gap routing, plate spacing, plates in all four directions, labels on lines that leave a plate',
  scene: () => {
    // Fictional claims processor. Counts are one made-up month.
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const plates = [
      { id: 'core', x: 0, y: 0, w: 18, d: 14, pal: 'ours', name: 'CORE', tip: tip('Claims core', 'Example', 'Everything the processor runs itself.') },
      { id: 'bank', x: 25, y: 3, w: 8, d: 8, pal: 'vendor', name: 'BANK', tip: tip('Payment bank', 'Outside', 'Moves the money.') },
      { id: 'shops', x: 2, y: -12, w: 9, d: 8, pal: 'vendor', name: 'SHOPS', tip: tip('Repair shops', 'Outside', 'Quote and repair vehicles.') },
      { id: 'cred', x: 3, y: 19, w: 9, d: 8, pal: 'vendor', name: 'BUREAU', tip: tip('Credit bureau', 'Outside', 'Checks the claimant\'s history.') },
      { id: 'pool', x: 21, y: 18, w: 10, d: 8, pal: 'gh', name: 'ADJUSTERS', tip: tip('Adjuster pool', 'Outside', 'Contract adjusters paid per claim.') },
      { id: 'fraud', x: 21, y: -11, w: 9, d: 8, pal: 'vendor', name: 'SCORING', tip: tip('Fraud scoring', 'Outside', 'A vendor model that scores each claim.') },
    ];
    const objs = [
      { id: 'intake', zone: 'core', x: 2.5, y: 2, w: 4.5, d: 3.5, h: 2.4, pal: 'fresh', label: 'Intake API', sub: '8,400 claims a month', tip: tip('Intake API', 'Example number', 'Receives every new claim.') },
      { id: 'rules', kind: 'sheet', zone: 'core', x: 9.5, y: 2, w: 4.5, d: 3.2, rows: 5, cols: 3, flag: [2], loss: 2300, label: 'Payout rules', sub: '86 rules', tip: tip('Payout rules', 'Example number', '86 rules, one flagged for review.') },
      { id: 'ledger', kind: 'cyl', zone: 'core', x: 7, y: 8, w: 3.6, d: 3.6, h: 2.6, pal: 'vendor', label: 'Claims ledger', sub: '2.1M rows', tip: tip('Claims ledger', 'Example number', 'One row per claim event.') },
      { id: 'queue', kind: 'queue', zone: 'core', x: 12, y: 8, w: 4.5, d: 3, h: 1.2, pal: 'stale', label: 'Review queue', sub: '312 waiting', tip: tip('Review queue', 'Example number', 'Claims waiting for a person.') },
      { id: 'gbank', kind: 'box', zone: 'bank', x: 27, y: 5, w: 4, d: 4, h: 2, pal: 'vendor', label: 'Bank gateway', sub: '$6.4M a month', tip: tip('Bank gateway', 'Example number', 'Pays approved claims.') },
      { id: 'quotes', kind: 'units', zone: 'shops', x: 4.5, y: -9.5, cols: 6, cell: 0.8, gap: 0.2, h: 0.7, counts: [{ n: 16, pal: 'off' }, { n: 5, pal: 'stale' }], label: '21 shops', sub: '5 slow to quote', tip: tip('Repair shops', 'Example number', '16 answer within a day, 5 take longer.') },
      { id: 'bureau', kind: 'globe', zone: 'cred', x: 5.5, y: 21.5, w: 4, d: 4, pal: 'exist', label: 'Credit bureau', sub: '5,900 lookups', tip: tip('Credit bureau', 'Example number', 'Lookups this month.') },
      { id: 'adj', kind: 'people', zone: 'pool', x: 24, y: 21, n: 3, size: 1.4, label: 'Adjusters', sub: '38 on call', tip: tip('Adjusters', 'Example number', '38 on call, 3 drawn.') },
      { id: 'score', kind: 'chip', zone: 'fraud', x: 23.5, y: -8.5, w: 4, d: 4, h: 0.8, pal: 'key', label: 'Fraud model', sub: '2.9% flagged', tip: tip('Fraud model', 'Example number', 'Scores every claim before payout.') },
    ];
    const arrows = [
      { from: 'intake', to: 'rules', label: 'new claim', n: 8400 },
      { from: 'rules', to: 'gbank', n: 6100, label: '6,100 paid', tone: 'off' },
      { from: 'queue', to: 'adj', n: 312, label: '312 assigned' },
      { from: 'intake', to: 'quotes', label: 'vehicle claims', dash: true },
      { from: 'ledger', to: 'bureau', label: 'history check' },
      { from: 'rules', to: 'score', label: 'score', tone: 'key' },
      { from: 'ledger', to: 'queue', tether: true },
    ];
    return { plates, objs, arrows, steps: [] };
  },
  opts: { scale: 14 },
});
