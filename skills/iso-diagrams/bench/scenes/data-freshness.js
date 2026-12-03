(window.BENCH = window.BENCH || []).push({
  id: 'data-freshness',
  title: 'Data freshness',
  stresses: 'pipeline across plates with units, discs and stale marks; many small objects and labels',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const scene = {
      plates: [
        { id: 'src', pal: 'vendor', name: 'SOURCES', tip: tip('Sources', 'Outside the warehouse', 'Three systems that hold the raw facts: product usage, money in, and customer accounts.') },
        { id: 'wh', pal: 'ours', name: 'WAREHOUSE', tip: tip('Warehouse', 'Ours', 'One store with three layers. Every dashboard and report reads from the top layer.') },
        { id: 'out', pal: 'gh', name: 'WHO READS IT', tip: tip('Who reads it', 'Today', 'Finance, sales and the exec team. Nobody reads the raw layer.') },
        { id: 'tl', lane: 1, w: 27, d: 5.5, pal: 'prod', name: 'LAST 14 DAYS', nameAt: 'back',
          ticks: [{ at: 2, label: 'NOV 1' }, { at: 8.4, label: 'NOV 5' }],
          now: 22.8,
          spans: [{ from: 8.4, to: 22.8, label: '9 days, no CRM rows', tone: 'red', y: 1.8 }],
          tip: tip('Timeline', 'Measured', 'The CRM sync wrote its last rows on Nov 5. Today is Nov 14: nine days with nothing new from it.') },
      ],
      objs: [
        { id: 'app', kind: 'cyl', zone: 'src', row: 0, w: 4.5, d: 4.5, h: 3.4, pal: 'off', label: 'App database', sub: '1.2M rows a day', tip: tip('App database', 'Loading today', 'Product events and accounts. Loads every night; last load Nov 14, 02:10.') },
        { id: 'pay', kind: 'cyl', zone: 'src', row: 1, w: 4.5, d: 4.5, h: 3.4, pal: 'off', label: 'Payments', sub: '310k rows a day', tip: tip('Payments', 'Loading today', 'Charges, refunds and invoices from the payment processor. Last load Nov 14, 02:25.') },
        { id: 'crm', zone: 'src', row: 2, w: 4.5, d: 4.5, h: 2.6, pal: 'stale', mark: 'wait', label: 'CRM', sub: 'last sync Nov 5', signal: { code: '9 DAYS', text: 'no new rows', tone: 'red', h: 4 }, tip: tip('CRM', 'Break', 'Deals, owners and renewal dates. The nightly sync job failed on Nov 5 when the CRM rotated an API token, and it has not run since.', 'The job exits quietly, so no error reaches anyone.') },
        { id: 'store', kind: 'discs', zone: 'wh', row: 1, w: 6, d: 6, pal: 'fresh', strong: true, label: 'Warehouse',
          layers: [{ pal: 'fresh', label: 'raw 214' }, { pal: 'fresh', label: 'modeled 68' }, { pal: 'fresh', label: 'reporting 22' }],
          tip: tip('Warehouse', 'Ours', 'Raw: 214 tables copied as they arrive. Modeled: 68 tables joined and cleaned, including revenue by account. Reporting: 22 tables the dashboards read.', 'The modeled revenue tables join payments to CRM accounts, so a stale CRM makes every revenue number miss new deals.') },
        { id: 'dash', kind: 'screen', zone: 'out', row: 0, w: 4.5, h: 3.2, pal: 'stale', mark: 'wait', label: 'Revenue dashboard', sub: 'looks fine', tip: tip('Revenue dashboard', 'Stale', 'Opened about 60 times a week. Shows no error; the newest CRM-based figure is dated Nov 5.') },
        { id: 'rep', kind: 'docs', zone: 'out', row: 2, w: 4, d: 3, n: 3, pal: 'stale', label: 'Weekly finance report', sub: 'sent Mondays', tip: tip('Weekly finance report', 'Stale', 'Built from the reporting layer every Monday. The Nov 10 report went to finance with 5 days of CRM data missing.') },
      ],
      arrows: [
        { from: 'app', to: 'store', n: 1200, label: '1.2M rows/day', tone: 'off' },
        { from: 'pay', to: 'store', n: 310, label: '310k rows/day', tone: 'off' },
        { from: 'crm', to: 'store', dash: true, tone: 'stale', label: '0 rows since Nov 5' },
        { from: 'store', to: 'dash', label: 'reads' },
        { from: 'store', to: 'rep', label: 'reads' },
      ],
      steps: [
        { hot: ['crm'], go: [], t: '1. On Nov 7 the sales team closes a $48,000 renewal for Birch Labs and logs it in the CRM.' },
        { hot: ['crm', 'store'], go: ['crm>store'], t: '2. The nightly sync should copy that deal to the warehouse. It last ran on Nov 5, so the deal never leaves the CRM.' },
        { hot: ['app', 'pay', 'store'], go: ['app>store', 'pay>store'], t: '3. Nothing looks broken: the app database and payments still load about 1.5 million rows a day.' },
        { hot: ['store'], go: [], t: '4. The modeled revenue tables join payments to CRM accounts, so Birch Labs is missing from the reporting layer.' },
        { hot: ['store', 'dash'], go: ['store>dash'], t: '5. The revenue dashboard reads that layer, shows no error and looks complete.' },
        { hot: ['store', 'rep'], go: ['store>rep'], t: '6. The weekly finance report ran Monday Nov 10 on the same gap and went out with CRM revenue five days short.' },
        { hot: ['tl', 'crm'], go: [], t: '7. Nine days on, no alert has fired: the freshness check watches the warehouse, not the CRM sync.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
