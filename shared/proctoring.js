// Shared policy: changes here affect both session validation and the React UI.
export const DEFAULT_RULES = {
  gaze: true,
  objects: true,
  audio: true,
  focus: true,
  gazeThreshold: 35,
};
export const MAX_TAB_SWITCHES = 3;
export const SUSPICION_WEIGHTS = { high: 25, medium: 15, low: 5 };
export const INITIAL_METRICS = {
  gaze: 0,
  gazeStatus: 'secure',
  gazeX: 0,
  gazeY: 0,
  objects: 'Clear',
  objectStatus: 'secure',
  audio: 0,
  facePresent: false,
  multipleFaces: false,
  fps: 0,
  focused: true,
  pastes: 0,
  keystrokes: 0,
  tabSwitches: 0,
};

export function ruleForIncident(title) {
  if (/gaze/i.test(title)) return 'gaze';
  if (/object|phone|reference/i.test(title)) return 'objects';
  if (/audio|acoustic|noise/i.test(title)) return 'audio';
  if (/window|fullscreen|tab switch/i.test(title)) return 'focus';
  return null;
}

export function integrityRating(suspicion) {
  const score = Math.max(0, 100 - suspicion);
  return {
    score,
    level: score > 80 ? 'secure' : score > 40 ? 'warning' : 'critical',
    verdict:
      score > 80
        ? 'LOW RECORDED SUSPICION'
        : score > 40
          ? 'MANUAL REVIEW RECOMMENDED'
          : 'HIGH SUSPICION — REVIEW REQUIRED',
  };
}
