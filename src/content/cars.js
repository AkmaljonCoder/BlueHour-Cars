// One entry per car. To add a car: put its GLB in public/models and add an entry here.
//
// Model conventions: metres, Y up, nose towards +Z, ground at Y = 0, centred on the origin.
// The car's left side is therefore +X.
//
// parts: offset  = metres moved when exploded, relative to the assembled position
//        rotation = radians added when exploded
//        delay    = seconds after the exploded view starts moving (0 to 1.9)
//        lead     = axis that moves first ('x', 'y' or 'z'), so a part lifts clear before it spreads
//        main     = labelled on small screens too
// After changing any of these, run: npm run check:explosion
const part = (label, description, offset, delay, { rotation = [0, 0, 0], lead = null, main = false } = {}) => ({
  label, description, offset, rotation, delay, lead, main,
})

export const cars = [
  {
    slug: 'vesper',
    name: 'BlueHour Vesper',
    shortName: 'Vesper',
    type: 'Electric coupé',
    paint: { name: 'Midnight Blue', color: '#0a1c4d' },
    model: '/models/vesper.glb',
    shadow: '/images/vesper-shadow.png',
    poster: '/images/vesper-poster.webp',
    specs: [
      { label: 'Power', value: '380 kW' },
      { label: 'Range', value: '560 km' },
      { label: '0 to 100 km/h', value: '3.9 s' },
      { label: 'Battery', value: '92 kWh' },
      { label: 'Drive', value: 'Dual motor, all-wheel' },
      { label: 'Seats', value: '2 + 2' },
    ],
    parts: {
      body_shell: part('Body shell', 'The main structure that carries every outer panel.', [0, 1.6, 0], 0.4, { main: true }),
      bonnet: part('Bonnet', 'A single wide panel above the front motor.', [0, 0.75, 1.35], 0, { rotation: [-0.12, 0, 0], lead: 'y', main: true }),
      boot_lid: part('Boot lid', 'Closes the rear luggage space.', [0, 0.75, -1.35], 0, { rotation: [0.12, 0, 0], lead: 'y' }),
      bumper_front: part('Front bumper', 'Shapes the nose and guides air under the car.', [0, 0.1, 1.25], 0.1, { lead: 'z' }),
      bumper_rear: part('Rear bumper', 'Finishes the tail below the light line.', [0, 0.1, -1.25], 0.1, { lead: 'z' }),
      door_L: part('Left door', 'A long, frameless coupé door.', [1.4, 0.35, 0], 0.7, { lead: 'x', main: true }),
      door_R: part('Right door', 'A long, frameless coupé door.', [-1.4, 0.35, 0], 0.7, { lead: 'x' }),
      glass_front: part('Windscreen', 'A steeply raked front window.', [0, 2.1, 0], 0.4, { main: true }),
      glass_rear: part('Rear window', 'Follows the fastback line down to the tail.', [0, 2.1, 0], 0.4),
      glass_roof: part('Glass roof', 'One uninterrupted pane above both rows.', [0, 2.25, 0], 0.4),
      headlights: part('Headlights', 'Two slim lines of warm light.', [0, 0.1, 1.75], 0, { lead: 'z', main: true }),
      taillights: part('Taillights', 'One continuous line across the tail.', [0, 0.1, -1.75], 0, { lead: 'z' }),
      mirror_L: part('Left mirror', 'A compact mirror on a slim arm.', [1.95, 0.55, 0.15], 0.15, { lead: 'x' }),
      mirror_R: part('Right mirror', 'A compact mirror on a slim arm.', [-1.95, 0.55, 0.15], 0.15, { lead: 'x' }),
      seats_front: part('Front seats', 'Two low, supportive seats.', [0, 0.6, 0], 1.15, { main: true }),
      seats_rear: part('Rear seats', 'Two smaller seats for shorter trips.', [0, 0.6, -0.3], 1.15, { lead: 'y' }),
      dashboard: part('Dashboard', 'A calm, horizontal instrument panel.', [0, 0.6, 0.45], 1.15, { lead: 'y', main: true }),
      steering_wheel: part('Steering wheel', 'A slim wheel with a clear view ahead.', [0, 0.75, 0.2], 1.1, { lead: 'y' }),
      floor_chassis: part('Floor and chassis', 'The flat base that everything is mounted to.', [0, 0, 0], 1.9),
      battery_pack: part('Battery pack', 'Sits low between the axles.', [0, 0.38, 0], 1.55, { main: true }),
      motor_front: part('Front motor', 'Drives the front wheels.', [0, 0.4, 0], 1.6, { main: true }),
      motor_rear: part('Rear motor', 'Drives the rear wheels.', [0, 0.4, 0], 1.6),
      suspension_front: part('Front suspension', 'Connects the front wheels to the chassis.', [0, 0.1, 0.6], 1.75, { lead: 'y' }),
      suspension_rear: part('Rear suspension', 'Connects the rear wheels to the chassis.', [0, 0.1, -0.6], 1.75, { lead: 'y' }),
      wheel_FL: part('Front left wheel', 'Multi-spoke wheel with brake disc.', [0.95, 0.05, 0.15], 1.65, { lead: 'x', main: true }),
      wheel_FR: part('Front right wheel', 'Multi-spoke wheel with brake disc.', [-0.95, 0.05, 0.15], 1.65, { lead: 'x' }),
      wheel_RL: part('Rear left wheel', 'Multi-spoke wheel with brake disc.', [0.95, 0.05, -0.15], 1.65, { lead: 'x' }),
      wheel_RR: part('Rear right wheel', 'Multi-spoke wheel with brake disc.', [-0.95, 0.05, -0.15], 1.65, { lead: 'x' }),
    },
  },
]

export const findCar = (slug) => cars.find((car) => car.slug === slug)
