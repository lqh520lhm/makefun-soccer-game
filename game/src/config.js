// Backyard Cup — all tuning numbers live here. Balance changes touch only this file.
export const CFG = {
  W: 1280,
  H: 720,
  // Pitch: green area with a margin for the crowd stands.
  pitch: { x: 70, y: 96, w: 1140, h: 528 },
  goalDepth: 26,
  goalWidth: 150,
  matchSeconds: 180, // 3 minutes
  winGoals: 3, // first to 3 ends the match
  // Players
  playerRadius: 13,
  walkSpeed: 205,
  sprintSpeed: 305,
  accel: 1400,
  // Ball
  ballRadius: 8,
  ballFriction: 0.985, // per-frame (60fps) damping; a pass still travels ~450px
  passSpeed: 430,
  shootSpeed: 640,
  shootChargeMax: 0.9, // seconds held for full power
  dribbleOffset: 20, // ball sits this far ahead of the carrier
  trapRadius: 26, // loose ball pickup range
  // Stamina
  staminaMax: 100,
  sprintDrain: 26, // per second
  staminaRegen: 15, // per second while not sprinting
  tackleCost: 18,
  tackleRange: 34,
  tackleCooldown: 0.8, // seconds of stagger after a missed tackle
  tackleStealChance: 0.75,
  // AI
  keeperReact: 0.3, // seconds before the keeper commits to a dive
  keeperDiveError: 35, // px of error in the keeper's read of a shot
  keeperSaveRadius: 25, // glove reach while diving
  pressInterval: 1.2, // seconds between opponent press decisions
  passLead: 0.3, // seconds of lead on a through pass
  // Colours: home = red shirts, away = blue shirts (street teams, no real clubs).
  home: { shirt: '#e33f2f', shorts: '#ffffff', socks: '#e33f2f', name: 'RED', full: 'Red Rovers' },
  away: { shirt: '#2f6fe3', shorts: '#101418', socks: '#2f6fe3', name: 'BLU', full: 'Blue Blockers' },
};
