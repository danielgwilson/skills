(window.BENCH = window.BENCH || []).push({
  id: 'agent-guardrails',
  title: 'Agent guardrails',
  stresses: 'trust-boundary rim, one gate, a 3-slab stacked box, an agent chip, red crossings',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const scene = {
      layout: { rowGap: 4 },
      plates: [
        { id: 'ask', pal: 'gh', name: 'WHO ASKS', tip: tip('Who asks', 'Today', 'The 12-person support team, working tickets in the helpdesk.') },
        { id: 'rt', pal: 'ours', name: 'ACME OPS AGENT', edge: 'trust', tip: tip('Ops agent runtime', 'Ours', 'Everything inside the rim runs in Acme\'s cloud account and holds Acme\'s credentials.') },
        { id: 'sys', pal: 'vendor', name: 'SYSTEMS', tip: tip('Systems it touches', 'Outside the rim', 'The customer database, the billing system and the mail provider.') },
      ],
      objs: [
        { id: 'team', kind: 'people', zone: 'ask', n: 4, size: 1.3, label: 'Support team', sub: '12 people', tip: tip('Support team', 'Example number', '12 people. Together they send the agent about 140 asks on a weekday.') },
        { id: 'desk', kind: 'screen', zone: 'ask', row: 1, w: 4, h: 3, pal: 'exist', ctx: true, label: 'Helpdesk', tip: tip('Helpdesk', 'Scenery', 'Where tickets live. Staff type the ask here; the agent reads it from here.') },
        { id: 'agent', kind: 'chip', zone: 'rt', row: 0, col: 0, w: 4.5, d: 4.5, pal: 'fresh', strong: true, label: 'Ops agent', sub: '140 asks a day', tip: tip('Ops agent', 'Ours', 'About 140 asks a day: 52 become database or billing writes, 88 become customer emails.', 'It holds a mail key. It does not hold a database or billing key; those sit behind the gateway.') },
        { id: 'gw', kind: 'gate', zone: 'rt', row: 1, col: 1, w: 1.5, d: 5, h: 4.4, pal: 'gate', label: 'Approval gateway', sub: '52 writes a day', tip: tip('Approval gateway', 'The one gate', 'Checks every write to the customer database and billing against the policy tiers.', '44 of 52 writes a day are approved automatically. 8 wait for a person, median 4 minutes.') },
        { id: 'policy', zone: 'rt', row: 2, col: 1, w: 4, d: 3.5, h: 3.6, stack: 3, pal: 'gate', label: 'Policy tiers', sub: 'auto · review · human', tip: tip('Policy tiers', 'Ours', 'Three slabs, bottom to top: auto-approve (notes, tags, status: 44 a day), second-look rules (account edits, passed automatically if rules hold), human approval (refunds over $100, plan changes: 8 a day).', 'Example thresholds.') },
        { id: 'db', kind: 'cyl', zone: 'sys', row: 1, w: 4.5, d: 4.5, h: 3.8, pal: 'vendor', label: 'Customer database', below: true, sub: '38 writes a day', tip: tip('Customer database', 'Outside the rim', 'Notes, tags, address and status changes. 38 writes a day, 33 auto-approved, 5 sent to a person.') },
        { id: 'bill', zone: 'sys', row: 2, w: 4.5, d: 4, h: 2.6, pal: 'vendor', label: 'Billing', sub: '14 writes a day', tip: tip('Billing', 'Outside the rim', 'Refunds, credits and plan changes. 14 writes a day, 11 auto-approved, 3 sent to a person.') },
        { id: 'mail', zone: 'sys', row: 0, w: 4.5, d: 4, h: 2.6, pal: 'vendor', lab: [150, 62], label: 'Mail provider', sub: '88 emails a day', signal: { code: 'NO GATE', text: '88 emails a day', tone: 'red', h: 4 }, tip: tip('Mail provider', 'Break', 'The agent sends customer email with its own mail key. 88 a day go out with no approval, no policy check and no rate limit.', 'Finding for the next quarter: route email through the same gateway.') },
      ],
      arrows: [
        { from: 'team', to: 'desk', ctx: true, tether: true },
        { from: 'desk', to: 'agent', n: 140, unit: ' asks', crossOk: true, tone: 'ink' },
        { from: 'agent', to: 'gw', n: 52, unit: ' writes', tone: 'off' },
        { from: 'gw', to: 'policy', tether: true },
        { from: 'gw', to: 'db', n: 38, tone: 'off' },
        { from: 'gw', to: 'bill', n: 14, tone: 'off' },
        { from: 'agent', to: 'mail', n: 88, unit: ' emails', red: true, label: '88 emails, direct' },
      ],
      steps: [
        { hot: ['team', 'desk'], go: ['team>desk'], t: '1. Maya, on the support team, types in the helpdesk: "Refund order A-4471, $180, and tell the customer."' },
        { hot: ['desk', 'agent'], go: ['desk>agent'], t: '2. The ops agent picks the ask up, one of about 140 that day.' },
        { hot: ['agent', 'gw'], go: ['agent>gw'], t: '3. It sends the refund to the gateway as one write, one of 52 that day.' },
        { hot: ['gw', 'policy'], go: [], t: '4. The gateway checks the policy tiers: a refund over $100 is the human tier, so it waits. 8 writes a day wait like this.' },
        { hot: ['gw', 'bill'], go: ['gw>bill'], t: '5. A support lead approves in 4 minutes, and the gateway writes the $180 refund to billing.' },
        { hot: ['agent', 'mail'], go: ['agent>mail'], t: '6. The agent also emails the customer, using its own mail key. No gateway sees this message.' },
        { hot: ['mail'], go: [], t: '7. 88 emails like it leave every day unchecked. A wrong refund amount in that body would go out as written.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
