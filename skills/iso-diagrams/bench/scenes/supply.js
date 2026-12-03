// A made-up distribution business drawn with the props add-on, placed on a cell grid with port-to-port lines.
(function () {
const R = {
  make() {
    const PX = 9.4, PY = 9.6, X0 = 2.2, Y0 = 2.4, CELL = 5.2;
    const at = (c, r, w, d) => ({ x: X0 + c * PX + (CELL - w) / 2, y: Y0 + r * PY + (CELL - d) / 2, w, d });
    const O = {
      silo:   { ...at(0, 0, 3.4, 3.4), kind: 'silo', n: 2, pal: 'exist', label: 'Raw stock', sub: '62% full' },
      plant:  { ...at(1, 0, 5.2, 4.6), kind: 'factory', pal: 'exist', label: 'Plant 12A', sub: '4,100 units made' },
      rule:   { ...at(2, 0, 3.2, 3.2), kind: 'fxstack', pal: 'fresh', label: 'Reorder rule', sub: 'fires under 40%' },
      cust:   { ...at(3, 0, 4.2, 4.2), kind: 'towers', pal: 'exist', label: 'Customers', sub: '214 accounts' },
      inv:    { ...at(0, 1, 3.6, 3.6), kind: 'crate', n: 4, pal: 'key', label: 'Inventory', sub: '3,400 units' },
      wh:     { ...at(1, 1, 5.2, 4.2), kind: 'warehouse', pal: 'exist', label: 'Warehouse', sub: '38 docks' },
      fleet:  { ...at(2, 1, 5.2, 2.6), kind: 'truck', pal: 'blue', label: 'Fleet', sub: '18 trucks out' },
      orders: { ...at(3, 1, 3, 3.4), kind: 'checklist', n: 1, pal: 'vendor', label: 'Orders', sub: '1,240 open' },
      late:   { ...at(1, 2, 3, 3), kind: 'warning', n: 2, pal: 'stale', label: '', // the card is its name: a chip here would sit on the arrowhead
               
                card: { title: 'Late shipments', tag: 'This week', at: [-242, -172], from: [-10, 10], rows: [['Total', '12', 'bad'], ['Carrier A', '7', 'warn'], ['Carrier B', '5', 'warn'], ['Oldest', '4 days']] } },
      inb:    { ...at(2, 2, 5, 2.2), kind: 'container', n: 2, pal: 'teal', label: 'Inbound', sub: '40 containers' },
    };
    const objs = Object.entries(O).map(([id, o]) => ({ id, z: 0.6, ...o }));
    // each line names the side it leaves by and the side it arrives on; the engine joins the middles of the two sides
    const arrows = [
      { from: 'silo', to: 'plant', fromSide: 'x+', toSide: 'x-', label: 'feeds' },
      { from: 'plant', to: 'wh', fromSide: 'y+', toSide: 'y-', label: 'ships' },
      { from: 'inv', to: 'wh', fromSide: 'x+', toSide: 'x-', label: 'stocks' },
      { from: 'wh', to: 'fleet', fromSide: 'x+', toSide: 'x-', label: 'loads' },
      { from: 'fleet', to: 'orders', fromSide: 'x+', toSide: 'x-', label: 'delivers' },
      { from: 'cust', to: 'orders', fromSide: 'y+', toSide: 'x+', label: 'order' },
      { from: 'rule', to: 'plant', fromSide: 'x-', toSide: 'x+', label: 'reorders', dash: true },
      { from: 'wh', to: 'late', fromSide: 'y+', toSide: 'y-', label: 'misses the slot', red: true },
      { from: 'inb', to: 'late', fromSide: 'x-', toSide: 'x+', label: 'arrives' },
    ];
    const plates = [{ id: 'biz', x: 0, y: 0, z: 0, w: X0 * 2 + 3 * PX + CELL, d: Y0 * 2 + 2 * PY + CELL + 1.6, pal: 'gh', edgeName: 'Northfield Supply, one week', drops: false }];
    return { plates, objs, arrows, steps: [] };
  },
};

(window.BENCH = window.BENCH || []).push({ id: 'supply', title: 'A distribution business, with props', stresses: 'twelve composite props, port-to-port floor lines, automatic labels, one pinned card', scene: () => R.make(), opts: { scale: 17 } });
})();
