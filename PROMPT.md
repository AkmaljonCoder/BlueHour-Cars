# BlueHour Cars: website and 3D car showcase

## Goal
Build the website for BlueHour Cars, a fictional car company. It presents cars in 3D. The key feature is a cinematic exploded view: the car comes apart in the air, each part is labelled, then it reassembles.
Build ONE car now. Adding a car later must only need a GLB file and one data entry.
Site language: English. Keep all text in one place so other languages can be added later.

Work in the phases below. Stop after each one, show me the result and wait for my approval.

## The car
- Name: BlueHour Vesper. Type: closed electric coupé. Paint: deep midnight blue.
- It must not look like a real car. Remove any real logos, badges and names.
- Mark all specifications as sample data. Do not invent awards, reviews or safety claims.

## Phase 1: Car model (done separately in Blender)
I will provide public/models/vesper.glb with the part names listed below. Until it exists, build a simple placeholder car from basic shapes using exactly the same names, so the real file can replace it without code changes.
Parts: body_shell, bonnet, boot_lid, bumper_front, bumper_rear, door_L, door_R, glass_front, glass_rear, glass_roof, headlights, taillights, mirror_L, mirror_R, seats_front, seats_rear, dashboard, steering_wheel, floor_chassis, battery_pack, motor_front, motor_rear, suspension_front, suspension_rear, wheel_FL, wheel_FR, wheel_RL, wheel_RR
The paint material is named "paint".
I will also provide public/images/vesper-shadow.png (baked floor shadow) and public/images/vesper-poster.webp (still image for loading and devices without WebGL). Until they exist, use a simple soft shadow and a plain dark background.

## Phase 2: Website foundation
Stack: React + Vite, React Three Fiber v9, Drei 10, GSAP, Zustand, React Router. Use WebGL, not WebGPU. Check current documentation before using an API you are unsure of.
Routes:
- / : the showroom home page
- /cars/:slug : the car page
- /company : a short, simple page, ready for news and company life later
Keep one persistent 3D canvas across the showroom and car pages, so moving between them is a camera move and not a reload. Load the 3D code only on pages that need it.
Store all car content in one data file: name, type, paint, GLB path, specs, and for every part its label, short description, exploded offset, rotation and delay.

## Design
Mood: a cinematic showroom at blue hour, just after sunset.
- Near-black blue background with a thin twilight glow on the horizon
- Long soft light strips reflecting on the paint, so the dark car never becomes a black shape
- One warm accent colour taken from the car's lights, used only for buttons and active items
- One clean, wide typeface, large car name, little text, generous empty space
- No neon, glass-effect cards, purple gradients or dashboard look

Home page: opens directly on the car, turning slowly with its lights on. Show only its name, its type and an Explore button. No welcome text. Prepare next/previous navigation, but hide it while there is one car. Build a "Latest" strip for news, hidden while empty.

## Phase 3: Car page and exploded view
Controls: Exploded View, Reassemble, Rotate, Pause, Reset Camera, Sound on/off. Users can orbit, zoom and pan within limits, and never go under the floor.

Exploded view, about 4 seconds:
1. The lights dim and a thin band of light sweeps along the car.
2. The outer panels lift away first, then glass and doors, then seats and dashboard, then battery, motors, suspension and wheels.
3. Parts move in clear layers and never pass through each other.
4. They hang in the air with a very subtle float.
5. Labels with thin lines appear once the parts settle. They must not overlap, on desktop or phone.
6. Clicking a part highlights it, moves the camera to it and shows its description.
Reassembly plays in reverse, about 3 seconds, with parts settling firmly into place.
Use one GSAP timeline for both directions, so it can be reversed smoothly at any moment.
Add fine glowing dust and small light trails, calculated on the GPU. Keep them elegant and restrained, not an explosion of fire.

## Phase 4: Sound
I will provide car-explode, car-reassemble and car-ambient audio files. Until then, stay silent: do not synthesise placeholders.
Sync sounds to the timeline, prevent overlaps, pause them with the animation, start only after a user click, and remember the sound setting.

## Performance
- Limit pixel ratio to 2 on desktop and 1.5 on phones
- Render only when something is moving
- One real-time shadow light at most, with an HDRI for reflections
- Lower quality in steps on slow devices: resolution, then ambient occlusion, then bloom, then particles
- Show a real loading progress state
- Target 60 fps on a normal laptop and at least 30 fps on a mid-range phone

## Accessibility and fallbacks
- Everything works with a keyboard and has visible focus
- Respect reduced-motion settings with a short, calm transition
- Provide the part list as normal text for screen readers
- If WebGL is unavailable, show a still image and the car's information

## Phase 5: Check and finish
Test desktop and phone sizes, repeated fast clicks, reversing mid-animation, pausing, leaving the page mid-animation, and a slow connection. Report what you tested, what you could not test and any remaining problems.
Include a README explaining how to run the project, add another car and replace sounds, with credit and licence details for the car model.

Before you start, read the existing project folder and ask me about anything unclear. Then build the Phase 1 placeholder car and Phase 2 together, and stop to show me the result.