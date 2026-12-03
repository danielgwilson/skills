(window.BENCH = window.BENCH || []).push({
  id: 'ownership',
  title: 'Ownership map',
  stresses: 'people figures and bars, tether lines, data-driven heights',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    // pages last quarter, from the (fictional) pager export
    const H = (pages) => +(1 + pages * 0.05).toFixed(2);
    const scene = {
      layout: { plateGap: 6, rowGap: 4 },
      plates: [
        { id: 'own', pal: 'ours', name: 'ON THE ROTATION', tip: tip('On the rotation', 'Owned', 'Five areas with a named owner. Pages go to that person first, then to a backup if one is set.') },
        { id: 'none', pal: 'vendor', name: 'NO OWNER', tip: tip('No owner', 'Gap', 'Two areas the rotation does not cover. Alerts post to the team channel and page nobody by name.') },
      ],
      objs: [
        // row 0: the areas, row 1: their owners, same col
        { id: 'pay', zone: 'own', row: 0, col: 0, w: 3.4, d: 3.4, h: H(64), pal: 'fresh', label: 'Payments', sub: '64 pages', tip: tip('Payments', 'Owned', '64 pages last quarter. Owner Maya, backup Tomas.') },
        { id: 'search', zone: 'own', row: 0, col: 1, w: 3.4, d: 3.4, h: H(41), pal: 'fresh', label: 'Search', sub: '41 pages', tip: tip('Search', 'Owned', '41 pages last quarter. Owner Tomas, backup Priya.') },
        { id: 'auth', zone: 'own', row: 0, col: 2, w: 3.4, d: 3.4, h: H(37), pal: 'fresh', label: 'Auth', sub: '37 pages', tip: tip('Auth', 'Owned', '37 pages last quarter. Owner Priya, backup Tomas.') },
        { id: 'notif', zone: 'own', row: 0, col: 3, w: 3.4, d: 3.4, h: H(22), pal: 'fresh', label: 'Notifications', sub: '22 pages', tip: tip('Notifications', 'Owned', '22 pages last quarter. Owner Jonas, no backup.') },
        { id: 'bill', zone: 'own', row: 0, col: 4, w: 3.4, d: 3.4, h: H(12), pal: 'fresh', label: 'Billing exports', sub: '12 pages', tip: tip('Billing exports', 'Owned', '12 pages last quarter. Owner Lena, no backup.') },
  
        { id: 'maya', kind: 'people', zone: 'own', row: 1, col: 0, n: 1, size: 1.4, pal: 'fresh', label: 'Maya', below: true, tip: tip('Maya', 'Owner · Payments', 'On the rotation since March. Backup is Tomas.') },
        { id: 'tomas', kind: 'people', zone: 'own', row: 1, col: 1, n: 1, size: 1.4, pal: 'fresh', label: 'Tomas', below: true, tip: tip('Tomas', 'Owner · Search', 'Backs up Payments and is backed up by Priya.') },
        { id: 'priya', kind: 'people', zone: 'own', row: 1, col: 2, n: 1, size: 1.4, pal: 'fresh', label: 'Priya', below: true, tip: tip('Priya', 'Owner · Auth', 'Backs up Search. Tomas backs up Auth.') },
        { id: 'jonas', kind: 'people', zone: 'own', row: 1, col: 3, n: 1, size: 1.4, pal: 'fresh', label: 'Jonas', below: true, mark: 'warn', tip: tip('Jonas', 'No backup', 'Owns Notifications alone. When he is out, a page waits for him to be back.') },
        { id: 'lena', kind: 'people', zone: 'own', row: 1, col: 4, n: 1, size: 1.4, pal: 'fresh', label: 'Lena', below: true, mark: 'warn', tip: tip('Lena', 'No backup', 'Owns Billing exports alone. Also the nearest person awake when Data sync fires.') },
  
        { id: 'sync', zone: 'none', row: 0, col: 0, w: 3.4, d: 3.4, h: H(88), pal: 'exist', strong: true, mark: 'bad', label: 'Data sync', sub: '88 pages', signal: { code: '88', text: 'pages, most of any area', tone: 'red', h: 3 }, tip: tip('Data sync', 'No owner', '88 pages last quarter, the most of any area. Moved between teams in a reorg and never re-assigned.') },
        { id: 'img', zone: 'none', row: 0, col: 1, w: 3.4, d: 3.4, h: H(9), pal: 'exist', mark: 'bad', label: 'Image resizer', sub: '9 pages', tip: tip('Image resizer', 'No owner', '9 pages last quarter. Low volume, but the same gap.') },
      ],
      arrows: [
        { from: 'maya', to: 'tomas', tether: true },
        { from: 'tomas', to: 'priya', tether: true },
      ],
      steps: [
        { hot: ['sync'], t: '1. 03:10, a Tuesday: Data sync alerts on 40 minutes of lag. It paged 88 times last quarter.' },
        { hot: ['sync', 'none'], t: '2. No one is on the rotation for it, so the pager has no name to call. The alert posts to a channel.' },
        { hot: ['sync', 'lena'], t: '3. Lena is the first one awake. She owns Billing exports, not this, and picks it up anyway.' },
        { hot: ['lena', 'bill'], t: '4. While she works it, Billing exports has no one on it: Lena has no backup.' },
        { hot: ['priya', 'tomas', 'search'], go: ['tomas>priya'], t: '5. The same alert on Auth would have paged Priya, and Tomas if she missed it.' },
        { hot: ['jonas', 'lena', 'sync', 'img'], t: '6. Three gaps to close: an owner for Data sync, one for Image resizer, and a backup each for Jonas and Lena.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
