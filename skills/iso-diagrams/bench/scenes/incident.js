(window.BENCH = window.BENCH || []).push({
  id: 'incident',
  title: 'Incident timeline',
  stresses: 'a timeline plate with ticks, spans and NOW, plus two plates joined by arrows',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    // timeline: x = 4 + 0.25 * minutes after 14:02
    const scene = {
      plates: [
        { id: 'p-prov', pal: 'vendor', name: 'PAYMENT PROVIDER', tip: tip('Payment provider', 'Outside', 'Sends a signed webhook for every payment. Retries a failed delivery 5 times over about 30 minutes, then drops it.') },
        { id: 'p-acme', pal: 'ours', name: 'ACME PAYMENTS', tip: tip('Acme payments', 'Ours', 'The services that turn a payment webhook into a confirmed order.') },
        { id: 'p-cust', pal: 'gh', name: 'AFFECTED CUSTOMERS', tip: tip('Affected customers', 'Measured', '1,240 customers saw a payment confirmation late. 90 of them also got a duplicate email from the replay.') },
        { id: 'p-fix', pal: 'secret', name: 'FIX', float: true, above: 'sig', tip: tip('Fix', 'Not shipped', 'A test in CI that fails any change which breaks signature checks.') },
        { id: 'p-time', lane: 1, pal: 'gh', name: 'OUTAGE TIMELINE · NOV 3', nameAt: 'back', w: 62, d: 8,
          ticks: [{ at: 4, label: '14:02' }, { at: 13.5, label: '14:40' }, { at: 19.75, label: '15:05' }, { at: 56, label: '17:30' }],
          spans: [{ from: 4, to: 13.5, label: '38 min to detect', tone: 'red', y: 1.8 }, { from: 13.5, to: 19.75, label: '25 min to mitigate', tone: 'red', y: 1.8 }, { from: 19.75, to: 56, label: '2 h 25 to resolve', tone: 'red', y: 1.8 }],
          tip: tip('Outage timeline', 'Measured', 'Times from the incident log, all on Nov 3. Detect is change to alert, mitigate is alert to rollback, resolve is rollback to the last replayed event.') },
      ],
      objs: [
        { id: 'prov', zone: 'p-prov', w: 4.4, d: 4.4, h: 2.4, pal: 'vendor', label: 'Provider', sub: 'sends webhooks', tip: tip('Provider', 'Outside', 'Signs each webhook with a shared secret and posts it to Acme.') },
        { id: 'recv', zone: 'p-acme', w: 4.4, d: 4.4, h: 2.4, pal: 'fresh', label: 'Webhook receiver', tip: tip('Webhook receiver', 'Ours', 'Accepts the post and hands it to the signature check. Took the bad config at 14:02.') },
        { id: 'sig', kind: 'gate', zone: 'p-acme', w: 1.5, d: 6, h: 4.4, pal: 'gate', mark: 'bad', label: 'Signature check', signal: { code: '14:02', text: 'config change', tone: 'red', h: 3.4 }, tip: tip('Signature check', 'Break', 'The 14:02 config change pointed it at an empty secret, so every signature failed. Rolled back at 15:05.') },
        { id: 'queue', kind: 'queue', zone: 'p-acme', w: 4.6, d: 2.4, pal: 'fresh', label: 'Order queue', tip: tip('Order queue', 'Ours', 'Holds verified webhooks for the order service. Empty from 14:02 to 15:05.') },
        { id: 'order', zone: 'p-acme', w: 4.4, d: 4.4, h: 2.4, pal: 'fresh', label: 'Order service', tip: tip('Order service', 'Ours', 'Marks the order paid and sends the confirmation email.') },
        { id: 'lost', kind: 'docs', zone: 'p-acme', row: 1, col: 1, w: 3.4, d: 2.6, n: 5, pal: 'gate', label: 'Dropped events', sub: '1,330 webhooks', tip: tip('Dropped events', 'Measured', '1,330 webhooks failed all 5 retries and were dropped by the provider. They covered 1,240 customers.') },
        { id: 'replay', zone: 'p-acme', row: 1, col: 3, w: 4.4, d: 3.4, h: 1.8, pal: 'off', enter: 7, label: 'Replay job', sub: 'from provider log', tip: tip('Replay job', 'Run by hand', 'Pulls the dropped events from the provider log and resends them in order. Finished at 17:30.') },
        { id: 'ppl', kind: 'units', zone: 'p-cust', cols: 8, counts: [{ n: 57, pal: 'stale' }, { n: 5, pal: 'gate' }], label: '1,240 customers', sub: '1 block = 20', tip: tip('1,240 customers', 'Measured', '57 blocks are late confirmations only. 5 blocks (90 customers, rounded up to 100) also got a duplicate email when the replay overlapped a manual resend.') },
        { id: 'ci', zone: 'p-fix', w: 7, d: 4, h: 2, pal: 'fresh', faded: true, label: 'CI signature test', sub: 'planned', tip: tip('CI signature test', 'Planned', 'Signs a sample webhook and fails the build if the check rejects it. Would have blocked the 14:02 change.') },
      ],
      arrows: [
        { from: 'prov', to: 'recv', label: 'webhooks', crossOk: true },
        { from: 'recv', to: 'sig' },
        { from: 'sig', to: 'queue', label: 'valid' },
        { from: 'queue', to: 'order' },
        { from: 'sig', to: 'lost', red: true, label: 'rejected, retried, dropped' },
        { from: 'lost', to: 'replay', tone: 'off', enter: 7 },
        { from: 'replay', to: 'order', tone: 'off', enter: 7 },
        { from: 'order', to: 'ppl', label: 'late email', tone: 'stale' },
        { from: 'ci', to: 'sig', dash: true, label: 'would have stopped it' },
      ],
      steps: [
        { hot: ['sig', 'p-time'], go: [], t: '1. 14:02: a config change ships and the signature check starts reading an empty secret.' },
        { hot: ['prov', 'recv'], go: ['prov>recv'], t: '2. 14:07: the provider posts the webhook for order A-48213, a $84 payment.' },
        { hot: ['recv', 'sig', 'lost'], go: ['recv>sig', 'sig>lost'], t: '3. The check rejects it. The provider retries 5 times over 30 minutes, then drops it.' },
        { hot: ['lost', 'order'], go: [], t: '4. Customer A-48213 waits with no confirmation, and so do 1,239 others.' },
        { hot: ['p-time'], go: [], t: '5. 14:40: an alert fires, 38 minutes after the change. A support spike finally tripped it.' },
        { hot: ['sig', 'queue', 'order'], go: ['sig>queue', 'queue>order'], t: '6. 15:05: rollback. New webhooks pass the check and reach the order service again.' },
        { hot: ['lost', 'replay', 'order', 'ppl'], go: ['lost>replay', 'replay>order', 'order>ppl'], t: '7. By 17:30 the replay job has resent every dropped event. A-48213 is confirmed, 3 h 23 min late.' },
        { hot: ['ci', 'sig'], go: ['ci>sig'], t: '8. The fix: a CI test that fails any change which breaks signature checks.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
