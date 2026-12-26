// Values shared every frame between 3D components, kept outside React on purpose.
export const HEADING = 0.62 // resting angle of the car, in radians

export const live = {
  turntable: null, // group that turns the car
  headingTarget: HEADING, // angle the turntable is moving to, or null when it is free
  parts: null, // Map: part id -> { node, box, closedBox }
  time: 0, // position in the exploded-view timeline, in seconds
  clock: 0, // seconds of unpaused animation
  nudge: null, // moves the camera from the keyboard
}

export const carHeading = () => live.headingTarget ?? live.turntable?.rotation.y ?? HEADING
