// One cell is three metres. All durations are seconds.
export const rules = Object.freeze({
  metres: 3, speed: 2, radius: .185, climbAngle: 60,
  itemSpacing: 3, // minimum walking distance, in cells
  bandageChance: .64, bandageHeal: 35, pipeChance: .78,
  pistolChance: .26, ammoChance: .76, pistolRounds: [4,6], boxRounds: [3,4],
  floorsPerMonster: 2, ordinaryHits: [2,3], enhancedHits: [5,6],
  wakeDistance: 6, beamRange: 15, wakeTime: 1.75, pursuit: .4,
  windup: .45, recovery: .55, regenDelay: 7, regenRate: 2, swipeDistance: 1.5, swipeDamage: [25,30], swipeCooldown: 1.5,
  shotDamage: 1, shotDelay: .16, swingTime: .47, stun: .08, reach: 2.7
})
export const relics=['Codex of Ash','Tome of Hollow Veins','Scripture of the Blind Ward','Aetherial Blood Crystal',"Dr. Vance’s Severed Eye"]
export const equipment=['Revolver','Medical pipe','Bandage','Empty hands']
