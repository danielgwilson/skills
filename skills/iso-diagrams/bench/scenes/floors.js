(window.BENCH = window.BENCH || []).push({
  id: 'floors',
  title: 'Parcel platform on three floors',
  stresses: 'three plates stacked in z, each shifted toward the viewer, objects on every level, arrows that drop between levels: what hides what, and where level-to-level lines run',
  scene: () => {
    // Fictional parcel carrier. Floors step down and toward the viewer by (5, 5), so a point keeps its screen column from floor to floor.
    const tip = (t, tag, ...b) => ({ t, tag, b });
    // Engine limit: an object with its own x and y but no z stands at z 0.6 whatever plate it names, so z is the plate's top (6 per level + 0.6) here.
    const S = 5; // floor-to-floor shift along both x and y
    const plates = [
      { id: 'surf', level: 2, x: 0, y: 0, w: 27, d: 9, pal: 'gh', name: 'SURFACES', drops: false, tip: tip('Surfaces', 'Example', 'What shippers, drivers and dispatchers touch.') },
      { id: 'plat', level: 1, x: S, y: S, w: 27, d: 10, pal: 'ours', name: 'DISPATCH', drops: false, tip: tip('Dispatch platform', 'Example', 'The services that plan and assign every parcel.') },
      { id: 'data', level: 0, x: 2 * S, y: 2 * S, w: 27, d: 10, pal: 'gh', name: 'DATA', tip: tip('Data floor', 'Example', 'Where every scan and shipment is stored.') },
    ];
    const objs = [
      // top floor
      { id: 'track', kind: 'screen', zone: 'surf', z: 12.6, x: 8, y: 3.5, w: 4, d: 1, h: 2.8, pal: 'exist', label: 'Tracking page', sub: '41,200 views a day', tip: tip('Tracking page', 'Example number', 'Public page where a shipper follows one parcel.') },
      { id: 'driver', kind: 'screen', zone: 'surf', z: 12.6, x: 14, y: 3.5, w: 4, d: 1, h: 2.8, pal: 'fresh', label: 'Driver app', sub: '1,180 drivers', tip: tip('Driver app', 'Example number', 'Phone app that shows a driver the day\'s stops.') },
      { id: 'console', kind: 'screen', zone: 'surf', z: 12.6, x: 19.5, y: 3.5, w: 4.5, d: 1, h: 3, pal: 'fresh', label: 'Ops console', sub: '64 dispatchers', tip: tip('Ops console', 'Example number', 'Where dispatchers see late parcels and reassign them.') },
      { id: 'ship', kind: 'people', zone: 'surf', z: 12.6, x: 24, y: 1, n: 4, size: 1.3, label: 'Shippers', sub: '9,300 accounts', tip: tip('Shippers', 'Example number', 'Businesses that send parcels.') },
      // middle floor (S, S) .. (S+27, S+10): each object sits 5 right and 5 down of the surface object it serves
      { id: 'api', zone: 'plat', z: 6.6, x: 11.5, y: 8.5, w: 4.5, d: 3.5, h: 2.6, pal: 'fresh', label: 'Parcel API', sub: '3.2M calls a day', tip: tip('Parcel API', 'Example number', 'Every app calls this one service.') },
      { id: 'plan', kind: 'chip', zone: 'plat', z: 6.6, x: 17.5, y: 8.5, w: 4, d: 4, h: 0.8, pal: 'fresh', label: 'Route planner', sub: '212k plans a day', tip: tip('Route planner', 'Example number', 'A model that builds each driver\'s route.') },
      { id: 'cust', kind: 'gate', zone: 'plat', z: 6.6, x: 23.5, y: 7, w: 1.4, d: 5, h: 4.2, pal: 'gate', label: 'Customs check', sub: '4% held', tip: tip('Customs check', 'Example number', 'Cross-border parcels wait here for paperwork.') },
      { id: 'queue', kind: 'queue', zone: 'plat', z: 6.6, x: 27.5, y: 8, w: 4, d: 3, h: 1.2, pal: 'stale', label: 'Dispatch queue', sub: '1,460 waiting', tip: tip('Dispatch queue', 'Example number', 'Parcels waiting for a driver.') },
      // bottom floor
      { id: 'hub', kind: 'units', zone: 'data', z: 0.6, x: 11, y: 14, cols: 8, cell: 0.8, gap: 0.2, h: 0.7, counts: [{ n: 29, pal: 'off' }, { n: 5, pal: 'stale' }, { n: 2, pal: 'gate' }], label: 'Parcels in the hub', sub: '1 block = 400 parcels', tip: tip('Hub inventory', 'Example number', '29 on schedule, 5 late, 2 lost.') },
      { id: 'scans', kind: 'stream', zone: 'data', z: 0.6, x: 20, y: 15.5, w: 6, d: 1.6, n: 4, itemPal: 'fresh', label: 'Scan events', sub: '9M a day', tip: tip('Scan events', 'Example number', 'Every barcode scan, in order.') },
      { id: 'ledger', kind: 'cyl', zone: 'data', z: 0.6, x: 28.5, y: 13.5, w: 4, d: 4, h: 2.8, pal: 'vendor', label: 'Shipment ledger', sub: '48M rows', tip: tip('Shipment ledger', 'Example number', 'One row per parcel per event.') },
    ];
    const arrows = [
      { from: 'track', to: 'api', label: 'lookup', tip: undefined },
      { from: 'driver', to: 'api', label: 'stops', over: true },
      { from: 'console', to: 'plan', label: 'reassign', over: true },
      { from: 'ship', to: 'cust', label: 'book', over: true },
      { from: 'api', to: 'plan', p: [[14.5, 10.5, 7.6], [18.5, 10.5, 7.6]] },
      { from: 'plan', to: 'cust' },
      { from: 'cust', to: 'queue', label: '96% pass' },
      { from: 'queue', to: 'ledger', label: 'assigned', over: true },
      { from: 'api', to: 'hub', label: 'status', over: true },
      { from: 'scans', to: 'ledger', tone: 'fresh', label: '9M events' },
    ];
    return { plates, objs, arrows, steps: [] };
  },
  opts: { scale: 14 },
});
