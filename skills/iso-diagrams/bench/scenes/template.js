(window.BENCH = window.BENCH || []).push({
  id: 'template',
  title: 'Template gateway',
  stresses: 'the starter scene: three plates, a gate, a skip arrow, the simplest case',
  scene: () => {
    const tip = (t, tag, ...b) => ({ t, tag, b });
    const scene = {
      // plates line up along x in this order; objects sit on their plate in rows (row 0 at the back) and columns
      plates: [
        { id: 'p-people', pal: 'gh', name: 'WHO BOOKS', tip: tip('Who books', 'Today', 'Patients on their phones and four front-desk staff.') },
        { id: 'p-ours', pal: 'ours', name: 'ACME PLATFORM', edge: 'trust', tip: tip('Acme platform', 'Ours', 'Runs in our cloud account. Holds the only EHR key.') },
        { id: 'p-ehr', pal: 'vendor', name: 'EHR VENDOR', tip: tip('EHR vendor', 'Outside', 'System of record for visits. We reach it only through its API.') },
        { id: 'p-next', pal: 'secret', name: 'PLANNED', float: true, above: 'pts', tip: tip('Planned', 'Not built', 'Reminders, scoped for next quarter.') },
      ],
      objs: [
        { id: 'pts', kind: 'people', zone: 'p-people', n: 3, lab: [-128, 6], label: 'Patients', sub: '~1,200 bookings a week', tip: tip('Patients', 'Example number', 'About 1,200 bookings a week, 80% from phones.') },
        { id: 'app', kind: 'screen', zone: 'p-people', w: 4, h: 3.2, pal: 'fresh', lab: [58, -6], label: 'Patient app', tip: tip('Patient app', 'Ours', 'Shows open slots and books in two taps.') },
        { id: 'desk', kind: 'people', zone: 'p-people', row: 1, n: 2, lab: [-74, 8], label: 'Front desk', tip: tip('Front desk', 'Four staff', 'Book for patients who call.') },
        { id: 'console', kind: 'screen', zone: 'p-people', row: 1, w: 4, h: 2.8, pal: 'exist', label: 'Staff console', tip: tip('Staff console', 'Existing', 'The internal console staff already use.') },
        { id: 'api', zone: 'p-ours', w: 5, d: 5, h: 2.6, pal: 'fresh', label: 'Scheduling API', tip: tip('Scheduling API', 'Ours', 'One endpoint for both surfaces.') },
        { id: 'check', kind: 'gate', zone: 'p-ours', w: 1.5, d: 6, h: 4.4, pal: 'gate', lab: [46, -14], label: 'Eligibility check', tip: tip('Eligibility check', 'The one check', 'Stops a booking when insurance is inactive. About 3% fail.') },
        { id: 'key', zone: 'p-ours', row: 1, col: 2, w: 3, d: 3, h: 1.6, pal: 'key', icon: 'key', label: 'EHR key', tip: tip('EHR key', 'Holds the credential', 'Only the API process can read it.') },
        { id: 'fails', kind: 'docs', zone: 'p-ours', row: 1, col: 1, w: 3.4, d: 2.6, n: 4, pal: 'gate', label: 'Failed bookings', tip: tip('Failed bookings', 'Worked by hand', 'Front desk calls each patient back.') },
        { id: 'ehr', kind: 'cyl', zone: 'p-ehr', w: 6, d: 6, h: 4.4, pal: 'vendor', strong: true, label: 'EHR', sub: 'visits, charts', tip: tip('EHR', 'Vendor', 'Where the visit lives once booked.') },
        { id: 'remind', zone: 'p-next', w: 7, d: 4, h: 2, pal: 'fresh', faded: true, label: 'Reminders', sub: 'planned', tip: tip('Reminders', 'Planned', 'Texts a patient the day before.') },
      ],
      // four names above carry `lab: [dx, dy]`: a pin, used where the automatic spot crowded a neighbour. Delete them and the engine places every name.
      // no paths: arrows are routed on the floor; n would set band width from a count
      arrows: [
        { from: 'pts', to: 'app' },
        { from: 'desk', to: 'console' },
        { from: 'app', to: 'api', label: 'book', crossOk: true },
        { from: 'console', to: 'api', label: 'same call', crossOk: true },
        { from: 'api', to: 'check' },
        { from: 'check', to: 'fails', red: true, label: 'insurance inactive' },
        { from: 'check', to: 'ehr', label: 'write visit' },
        { from: 'remind', to: 'pts', dash: true, label: 'planned' },
      ],
      steps: [
        { hot: ['pts', 'app'], go: ['pts>app'], t: '1. A patient opens the app and picks a Tuesday slot.' },
        { hot: ['app', 'api'], go: ['app>api'], t: '2. The app calls the scheduling API. Front-desk staff hit the same endpoint from the console.' },
        { hot: ['api', 'check'], go: ['api>check'], t: '3. The eligibility check looks up the insurance. About 3% of bookings stop here.' },
        { hot: ['check', 'fails'], go: ['check>fails'], t: '4. A failed booking lands in a list the front desk works by phone the same day.' },
        { hot: ['check', 'key', 'ehr'], go: ['check>ehr'], t: '5. A passing booking is written to the EHR with a key only the API can read.' },
        { hot: ['remind', 'pts'], go: ['remind>pts'], t: '6. Planned: a reminder text the day before. Not built yet.' },
      ],
    };
    return scene;
  },
  opts: { scale: 15 },
});
