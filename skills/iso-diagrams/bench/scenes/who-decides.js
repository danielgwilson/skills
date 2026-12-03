(window.BENCH = window.BENCH || []).push({
  id: 'who-decides',
  title: 'Who decides',
  stresses: 'decision and ask paths between people and boxes; many labelled arrows in a small area',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const scene = {
      layout: { rowGap: 2.2 },
      plates: [
        { id: 'p-ask', pal: 'gh', name: 'WHO ASKS', tip: tip('Who asks', 'Example numbers', 'Four groups across a 40-person company. Counts are requests each group brought to the weekly review last quarter.') },
        { id: 'p-decide', pal: 'ours', name: 'WHO DECIDES', tip: tip('Who decides', 'Example', 'One weekly meeting: the head of product, an engineering lead and one founder.') },
        { id: 'p-build', pal: 'ours', w: 9.8, d: 17, name: 'WHO BUILDS', tip: tip('Who builds', 'Example', 'Three engineers ship everything the company asks for.') },
        { id: 'p-out', pal: 'gh', w: 17.6, d: 17, name: 'SHIPPED LAST QUARTER', tip: tip('Shipped last quarter', 'Example numbers', '45 items shipped: 18 chosen at the review, 27 started by a direct message.') },
      ],
      objs: [
        { id: 'sales', zone: 'p-ask', row: 0, pal: 'exist', w: 3.6, d: 2.6, h: 1.6, label: 'Sales', sub: '30 asks', tip: tip('Sales', 'Example number', '30 requests brought to the review last quarter. Mostly customer-specific asks before a renewal.') },
        { id: 'support', zone: 'p-ask', row: 1, pal: 'exist', w: 3.6, d: 2.6, h: 1.6, label: 'Support', sub: '40 asks', tip: tip('Support', 'Example number', '40 requests brought to the review. The largest group by volume.') },
        { id: 'ops', zone: 'p-ask', row: 2, pal: 'exist', w: 3.6, d: 2.6, h: 1.6, label: 'Ops', sub: '20 asks', tip: tip('Ops', 'Example number', '20 requests brought to the review: internal tools and reports.') },
        { id: 'founders', zone: 'p-ask', row: 3, pal: 'exist', w: 3.6, d: 2.6, h: 1.6, label: 'Founders', sub: '10 asks', tip: tip('Founders', 'Example number', '10 requests brought to the review. They also send most direct messages.') },
        { id: 'dms', kind: 'docs', zone: 'p-ask', row: 4, w: 4, d: 3, n: 5, pal: 'gate', label: 'Direct messages', sub: '27 shipped',
          tip: tip('Direct messages', 'The skip', '27 of the 45 shipped items started as a message to an engineer. All four groups do it; no one else sees the request or the trade-off against other work.') },
        { id: 'gate', kind: 'gate', zone: 'p-decide', y: 1.6, w: 1.5, d: 22.2, h: 4.4, pal: 'gate', loss: 82, label: 'Weekly review', sub: '100 asks, 18 picked',
          tip: tip('Weekly review', 'The one decision point', '100 requests reached it last quarter. It picked 18 and left 82 waiting or declined, with a reason written down.') },
        { id: 'eng', kind: 'people', zone: 'p-build', x: 27.6, y: 11, n: 3, size: 1.3, label: 'Engineers', sub: '3 people',
          tip: tip('Engineers', 'Example', 'Three engineers. They take work from the review list and from messages.') },
        { id: 'shipped', kind: 'units', zone: 'p-out', x: 40, y: 9, counts: [{ n: 18, pal: 'fresh' }, { n: 27, pal: 'gate' }], cols: 9, label: '45 shipped', sub: '27 skipped the review (60%)',
          tip: tip('Shipped last quarter', 'Example number', '45 items. 18 came through the review and 27, which is 60%, did not.') },
      ],
      arrows: [
        { from: 'sales', to: 'gate', n: 30, tone: 'fresh', crossOk: true },
        { from: 'support', to: 'gate', n: 40, tone: 'fresh', crossOk: true },
        { from: 'ops', to: 'gate', n: 20, tone: 'fresh', crossOk: true },
        { from: 'founders', to: 'gate', n: 10, tone: 'fresh', crossOk: true },
        { from: 'gate', to: 'eng', n: 18, tone: 'fresh' },
        { from: 'dms', to: 'eng', n: 27, red: true, over: true, arc: true, p: [[5.8, 22.3, 0.8], [13.6, 22.3, 7.4], [27.4, 12.2, 1]], lat: 0.6, dx: 10, dy: 34, label: '27 skipped the review' },
        { from: 'eng', to: 'shipped', n: 45 },
      ],
      steps: [
        { hot: ['support'], t: '1. A support lead needs a CSV export of a customer\'s bookings. This is a made-up request.' },
        { hot: ['support', 'gate'], go: ['support>gate'], t: '2. She adds it to the weekly review list. Support brought 40 asks like it last quarter.' },
        { hot: ['gate'], t: '3. The review sees 100 asks and picks 18. The export is not one of them yet.' },
        { hot: ['founders', 'dms', 'eng'], go: ['dms>eng'], t: '4. So she messages an engineer, as people did 27 times, and the work starts that day.' },
        { hot: ['gate', 'eng'], go: ['gate>eng'], t: '5. Meanwhile the 18 picked items go to the same three engineers.' },
        { hot: ['eng', 'shipped'], go: ['eng>shipped'], t: '6. The engineers ship 45 things: 18 from the review and 27 from messages, so 60% skipped it.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
