import { create } from 'zustand'
import { cars } from './content/cars'

const SOUND_KEY = 'bluehour-sound'
const savedSound = () => {
  try { return localStorage.getItem(SOUND_KEY) !== 'off' } catch { return true }
}
const saveSound = (on) => {
  try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off') } catch { /* private mode: not remembered */ }
}

const closed = { open: false, paused: false, rotating: false, selected: null }

export const useStore = create((set) => ({
  carIndex: 0, // car shown in the showroom
  status: 'loading', // loading | ready | failed
  open: false, // where the exploded view is heading
  phase: 'closed', // where it is: closed | moving | open
  paused: false,
  rotating: false, // slow turn on the car page
  selected: null, // part id
  sound: savedSound(),
  resetTick: 0, // changes when the camera should return to its starting view

  stepCar: (step) => set((s) => ({ carIndex: (s.carIndex + step + cars.length) % cars.length })),
  showCar: (index) => set({ carIndex: index }),
  setStatus: (status) => set({ status }),
  setPhase: (phase) => set({ phase }),
  toggleOpen: () => set((s) => ({ ...closed, open: !s.open })),
  togglePaused: () => set((s) => ({ paused: !s.paused })),
  toggleRotating: () => set((s) => ({ rotating: !s.rotating || s.paused, paused: false, selected: null })),
  // Choosing a part also opens the car; the camera goes there once the parts have settled.
  select: (id) => set((s) => (id ? { open: true, selected: id, paused: false, rotating: false } : { selected: null, paused: s.paused })),
  resetCamera: () => set((s) => ({ selected: null, rotating: false, resetTick: s.resetTick + 1 })),
  toggleSound: () => set((s) => {
    saveSound(!s.sound)
    return { sound: !s.sound }
  }),
  closeCar: () => set(closed),
}))
