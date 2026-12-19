// A pending transformation owns one HP threshold. Keep the boss there until
// the phase has actually changed, including when a chain or poison hits again.
export function hpAfterDamage(battle, unit, damage, minimum = 0) {
  const spec = battle?.stage?.tactical;
  let floor = minimum;
  if (spec && !spec.batchA && !spec.round3 && unit.id === (spec.bossId ?? 'e_0')) {
    const phase = spec.phases?.[battle.tactical?.phase ?? 0];
    const threshold = phase?.requiresForm
      ? unit.battleForm !== phase.requiresForm && spec.awakenings?.[unit.id]?.at
      : phase?.at;
    if (threshold > 0) floor = Math.max(floor, Math.floor(unit.maxHp * threshold));
  }
  return Math.max(Math.min(unit.hp, floor), unit.hp - damage);
}
