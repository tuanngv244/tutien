export type OriginId =
  | "ORG_HERBALIST_FAMILY"
  | "ORG_CARAVAN_HAND"
  | "ORG_FALLEN_CLAN"
  | "ORG_REFUGEE_HUNTER";
export interface Point {
  x: number;
  y: number;
}
export interface OriginDefinition {
  id: OriginId;
  title: string;
  shortTitle: string;
  location: string;
  affiliation: string;
  description: string;
  advantage: string;
  starters: string[];
  lens: "herbs" | "logistics" | "courtyard" | "tracks";
  stageVariantId: string;
  contactName: string;
  contactRole: string;
  objective: string;
  targetName: string;
  itemId: string | null;
  opening: string;
  completion: string;
}
export interface Goods {
  name: string;
  description: string;
  icon: number;
}
export interface Listing {
  id: string;
  seller: string;
  mine: boolean;
  item: string;
  currency: string;
  price: number;
}
export interface Region {
  peaceful: boolean;
  name: string;
  description: string;
  art: number;
  width: number;
  height: number;
  posts: (Point & { name: string })[];
  obstacles: WorldDefinition["obstacles"];
  rocks: Point[];
  spawns: Point[];
  beast: string;
  elites: string[];
  boss: string;
  bossOre: string;
}
export interface Journey {
  room?: number;
  region: string;
  job: "" | "escort" | "raid" | "hunt";
  count: number;
  destination: number;
  events: number;
  notice: string;
}
export interface Attributes {
  attack: number;
  defense: number;
  skill: number;
  recovery: number;
}
export interface FieldClue {
  point: Point;
  name: string;
  frame: number;
  prompt: string;
  pieces: string[];
  take: number;
  ordered: boolean;
}
export interface StoryStep {
  lead: string;
  clue: FieldClue | null;
  finding: string;
  next: string;
  region: string;
  area: string;
  post: number;
  station: string;
  task: string;
  count: number;
  need: number;
  index: number;
  questId: string;
  title: string;
  action: string;
  target: Point;
  text: string;
  options: string[];
  reward: number;
}
interface CombatTarget extends Point {
  stats: Attributes;
  bind: number;
  slow: number;
  weak: number;
  mark: number;
}
export interface Beast extends CombatTarget {
  kind: number;
  id: string;
  hp: number;
  max: number;
  windup: number;
  aimAt?: Point | null;
  strikeTick?: number;
  rest: number;
}
export interface Visitor extends CombatTarget {
  ride: string;
  maxHp: number;
  impacts: Point[];
  castFrom: Point | null;
  aimAt: Point | null;
  gear: string[];
  form: string;
  castNumber: number;
  id: string;
  originId: OriginId;
  name: string;
  body: "male" | "female";
  hp: number;
  job: string;
  response: Encounter["response"];
  recovery: number;
}
export interface Field {
  slayer: string | null;
  self: CharacterSnapshot;
  day: number;
  players: Visitor[];
  mobs: Beast[];
}
export interface Content {
  bonuses: Record<string, Attributes>;
  regions: Record<string, Region>;
  homeGate: Point;
  goods: Record<string, Goods>;
  version: string;
  questId: string;
  origins: OriginDefinition[];
  worlds: Record<OriginDefinition["lens"], WorldDefinition>;
}
export interface WorldDefinition {
  width: number;
  height: number;
  spawn: Point;
  warden: Point;
  contact: Point;
  clue: Point;
  cart: Point;
  vendor: Point & {
    name: string;
    shop: string;
    greeting: string;
    stock: {
      item: string;
      currency: string;
      buy: number;
      sell: number | null;
    }[];
  };
  obstacles: (Point & { width: number; height: number })[];
  targets: (Point & { id: string })[];
}
export interface KnowledgeEntry {
  id: string;
  level: "HEARD" | "OBSERVED" | "VERIFIED" | "UNDERSTOOD";
  title: string;
  detail: string;
  source: string;
  acquiredAt: string;
}
export interface Encounter extends Pick<
  CombatTarget,
  "bind" | "slow" | "weak" | "mark"
> {
  haste: number;
  barrier: number;
  wounded: number;
  impacts: Point[];
  castFrom: Point | null;
  aimAt: Point | null;
  form: string;
  castNumber: number;
  formCooldown: number;
  state: "WAITING" | "ACTIVE" | "WON" | "ASSISTED";
  enemyHp: number;
  nextHit: number;
  recovery: number;
  dodgeCooldown: number;
  talentCooldown: number;
  readTracks: number;
  deflect: number;
  response: "strike" | "guard" | "dodge" | "talent" | "";
  impact: "hit" | "blocked" | "missed" | "deflected" | "";
  metCourier: boolean;
}
export interface CharacterSnapshot extends Point {
  stats: Attributes;
  level: number;
  story: StoryStep | null;
  trial: {
    key: string;
    name: string;
    text: string;
    goals: { label: string; have: number; need: number }[];
    ready: boolean;
  } | null;
  practice: {
    ride: string;
    mounts: string[];
    realm: number;
    layer: number;
    hunts: number;
    elites: number;
    jobs: number;
    bosses: number;
    bio: string;
    owned: string[];
    mastery: Record<string, number>;
    gear: string[];
  };
  journey: Journey;
  encounter: Encounter;
  id: string;
  name: string;
  originId: OriginId;
  body: "male" | "female";
  affiliation: string;
  membership: string;
  sectName: string;
  bounty: string;
  bountyWon: boolean;
  claimed: string[];
  maxHp: number;
  mana: number;
  maxMana: number;
  hp: number;
  copper: number;
  tradeRevision: number;
  version: number;
  quest: {
    id: string;
    state: "AVAILABLE" | "ACTIVE" | "READY_TO_COMPLETE" | "COMPLETED";
    stageVariantId: string;
    collected: string[];
  };
  capabilities: string[];
  unlocks: string[];
  inventory: Record<string, number>;
  knowledge: KnowledgeEntry[];
}
export interface Session {
  characterId: string;
  token: string;
}
export interface CommandResult {
  snapshot: CharacterSnapshot;
  message: string;
}
export interface ServerError {
  code: string;
  message: string;
}
export type Festival = {
  id: string;
  title: string;
  text: string;
  reward: string;
  quantity: number;
  until: number;
  claimed: boolean;
};
export interface WorldSnapshot {
  festivals?: Festival[] | null;
  bulletin?: string | null;
  room?: number;
  invitations: number;
  unread: number;
  region: string;
  field: (Omit<Field, "self"> & { self: CharacterSnapshot | null }) | null;
  events: number;
  t: "snapshot";
  serverTick: number;
  version: number;
  encounter: Encounter;
  ackSeq: number;
  moveSpeed?: number;
  mana: number;
  tradeRevision: number;
  x: number;
  y: number;
  hp: number;
}
