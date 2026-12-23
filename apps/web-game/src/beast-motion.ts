// Only the server can confirm a hit. Hold the last airborne pose if a packet
// arrives late, and discard it on interruption (windup gone, no contact).
export type AttackStyle = "bite" | "pounce" | "slam" | "drain";
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function ease(t: number) {
  const f = clamp(t);
  return f * f * (3 - 2 * f);
}
export function beastPose(
  style: AttackStyle,
  remaining: number,
  age: number,
  distance: number,
  reduced: boolean,
) {
  const heavy = style === "slam",
    drain = style === "drain";
  const flight = heavy ? 320 : drain ? 230 : style === "pounce" ? 185 : 215;
  const recovery = heavy ? 540 : drain ? 460 : 390;
  const preparing = remaining > 0;
  const impact = !preparing && age < recovery;
  const launch = preparing ? clamp(1 - remaining / flight) : 0;
  const coil = preparing
    ? ease(1 - (remaining - flight) / 290) * (1 - ease(launch * 2))
    : 0;
  // Forefeet land before the body settles. Leave the weight on them briefly,
  // then push back on the hind legs instead of reversing the flight.
  const retreat = ease(
    (age - (heavy ? 145 : 80)) / (recovery - (heavy ? 145 : 80)),
  );
  const extension = impact ? 1 - retreat : ease(launch);
  const land = impact ? Math.sin(Math.PI * clamp(age / 145)) : 0;
  const reach = Math.min(
    distance,
    heavy ? 19 : drain ? 12 : style === "pounce" ? 86 : 64,
  );
  const high = heavy ? 33 : drain ? 7 : style === "pounce" ? 20 : 14;
  const height = high * 4 * launch * (1 - launch);
  const returnHop =
    impact && !heavy && !drain ? 6 * Math.sin(retreat * Math.PI) : 0;
  return {
    extended: launch > 0.18 || (impact && retreat < 0.55),
    coil: reduced ? 0 : coil,
    offset: reduced ? 0 : extension * reach - coil * (heavy ? 9 : 6),
    lift: reduced ? 0 : height + returnHop,
    lean: reduced
      ? 0
      : coil * 0.065 - Math.sin(launch * Math.PI * 2) * 0.12 + land * 0.095,
    compression: reduced ? 0 : 0.065 * coil + 0.085 * land,
  };
}
