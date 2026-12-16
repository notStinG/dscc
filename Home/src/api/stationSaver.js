import { updateStations } from './index.js';
 
/*
 * Saves the station steppers once per burst of taps instead of once per tap.
 * Only one save runs at a time, so an older value can never overwrite a newer one.
 */
 
const SAVE_DELAY_MS = 800; // how long to wait after the last tap
 
let waiting = null; // { stations, onSaved, onError } that still has to be saved
let timer = null;
let running = null; // promise for the save loop, while one is running
 
// Call on every tap. Only the newest stations are kept.
export function saveStationsSoon(stations, { onSaved, onError }) {
  waiting = { stations, onSaved, onError };
  clearTimeout(timer);
  timer = setTimeout(flushStations, SAVE_DELAY_MS);
}
 
// Saves anything still waiting right now. Resolves when nothing is left to save
// (never rejects: a failed save is reported through onError).
export function flushStations() {
  clearTimeout(timer);
  if (!running) {
    running = saveWaiting().finally(() => { running = null; });
  }
  return running;
}
 
async function saveWaiting() {
  while (waiting) {
    const { stations, onSaved, onError } = waiting;
    waiting = null;
    try {
      await updateStations(stations);
      if (!waiting) onSaved(); // skip if there were more taps while saving
    } catch {
      if (!waiting) onError();
    }
  }
}