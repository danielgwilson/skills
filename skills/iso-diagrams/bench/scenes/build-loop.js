(window.BENCH = window.BENCH || []).push({
  id: 'build-loop',
  title: 'Build loop',
  stresses: 'a closed loop: return arrows behind the row and over it, weekly numbers on signals',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const scene = {
      plates: [
        { id: 'p-in', pal: 'gh', name: 'BACKLOG', tip: tip('Backlog', 'Existing', 'Tickets the team has written and ranked. Agents pick up the top ones.') },
        { id: 'p-agent', pal: 'ours', name: 'AGENT SESSIONS', tip: tip('Agent sessions', 'Ours', 'Each session works one ticket in its own branch. About two run at a time.') },
        { id: 'p-ci', pal: 'gh', name: 'CI', tip: tip('CI', 'Existing', 'Seven checks run on every push: build, types, lint, unit, integration, snapshot, security scan.') },
        { id: 'p-rev', pal: 'gh', name: 'HUMAN REVIEW', tip: tip('Human review', 'Existing', 'One engineer reads every change before it merges. No change skips this.') },
        { id: 'p-ship', pal: 'gh', name: 'SHIP', tip: tip('Ship', 'Existing', 'Merge to main, then deploy to production.') },
        { id: 'p-data', lane: 1, pal: 'gh', name: '', tip: tip('Rework rounds per week', 'Measured', 'Eight weeks of counts. A rework round is one time a reviewer sends a change back to the agent.') },
      ],
      objs: [
        { id: 'ticket', kind: 'docs', zone: 'p-in', w: 3.4, d: 2.6, n: 4, pal: 'exist', label: 'Ticket', sub: 'PAY-214', tip: tip('Ticket PAY-214', 'Example', 'Add a refund reason field to the order screen. Made-up ticket for this walk.') },
        { id: 'a1', kind: 'chip', zone: 'p-agent', w: 3.6, d: 3.6, pal: 'fresh', strong: true, label: 'Agent session', lab: [-46, 2], tip: tip('Agent session', 'Ours', 'Writes the change, runs the tests it can, opens a pull request.') },
        { id: 'a2', kind: 'chip', zone: 'p-agent', row: 1, w: 3.6, d: 3.6, pal: 'fresh', ctx: true, label: '', tip: tip('Another session', 'Running', 'Works a different ticket at the same time.') },
        { id: 'self', zone: 'p-agent', col: 1, w: 3.6, d: 3.6, h: 2, pal: 'off', label: 'Self-review', sub: 'added in week 5', tip: tip('Self-review', 'Added week 5', 'The agent re-reads its own diff against the ticket and the style guide, and fixes what it finds before CI runs.') },
        { id: 'ci', kind: 'units', zone: 'p-ci', cols: 7, counts: [{ n: 6, pal: 'off' }, { n: 1, pal: 'gate' }], label: '7 CI checks', sub: '6 pass, 1 fails', tip: tip('7 CI checks', 'Example run', 'A typical first push: the snapshot test fails and the agent fixes it. The other six pass.') },
        { id: 'rev', kind: 'gate', zone: 'p-rev', w: 1.5, d: 5, h: 4.4, pal: 'gate', label: 'Human review', sub: 'every change', tip: tip('Human review', 'Existing', 'A person approves or sends it back with comments. About 1 change in 3 goes back at least once.') },
        { id: 'merge', zone: 'p-ship', w: 3.4, d: 3.4, h: 1.6, pal: 'exist', label: 'Merge', tip: tip('Merge', 'Existing', 'Squash-merged to main once review approves.') },
        { id: 'deploy', kind: 'cyl', zone: 'p-ship', w: 3.4, d: 3.4, h: 2, pal: 'exist', label: 'Deploy', tip: tip('Deploy', 'Existing', 'Production deploy, about 10 minutes after merge.') },
        { id: 'bars', kind: 'bars', zone: 'p-data', values: [11, 12, 10, 11, 4, 3, 3, 3], labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'], showValues: true, cell: 1.6, gap: 0.3, h: 4.4, pal: 'stale', hot: [4, 5, 6, 7], hotPal: 'off', label: 'Rework rounds', sub: '1 bar = 1 week', signal: { code: '11 → 3', text: 'a week after self-review', tone: 'red', h: 3.4 }, tip: tip('Rework rounds per week', 'Measured', 'Weeks 1 to 4 average 11 rounds. Self-review shipped at the start of week 5; weeks 5 to 8 average 3.') },
      ],
      arrows: [
        { from: 'ticket', to: 'a1' },
        { from: 'a1', to: 'self', label: 'diff' },
        { from: 'self', to: 'ci', label: 'push' },
        { from: 'ci', to: 'rev', label: 'all green' },
        { from: 'rev', to: 'merge', tone: 'off', label: 'approved' },
        { from: 'merge', to: 'deploy' },
        { from: 'rev', to: 'a1', tone: 'stale', w: 8, label: 'rework' },
      ],
      steps: [
        { hot: ['ticket', 'a1'], go: ['ticket>a1'], t: '1. Ticket PAY-214, add a refund reason field, goes to one of two agent sessions.' },
        { hot: ['a1', 'self'], go: ['a1>self'], t: '2. The agent writes the change in 4 files, then reads its own diff and adds a missing test.' },
        { hot: ['self', 'ci'], go: ['self>ci'], t: '3. It pushes. Seven checks run: six pass, the snapshot test fails, and the agent fixes it.' },
        { hot: ['ci', 'rev'], go: ['ci>rev'], t: '4. Second push, all seven green. The change waits for a human reviewer.' },
        { hot: ['rev', 'a1'], go: ['rev>a1'], t: '5. The reviewer asks for one field to be renamed and sends it back. That is one rework round.' },
        { hot: ['rev', 'merge'], go: ['rev>merge'], t: '6. The agent renames it, checks stay green, and the reviewer approves.' },
        { hot: ['merge', 'deploy'], go: ['merge>deploy'], t: '7. Merged to main and deployed, 6 hours after the ticket was picked up.' },
        { hot: ['bars'], go: [], t: '8. Across the team, rework rounds fell from about 11 a week to 3 once self-review was added.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
