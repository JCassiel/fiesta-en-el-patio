export const VERSION = "2.0.0";
export const BUILD_LABEL = "v2.0 · Gran Verbena 3D";

export const CHARACTERS = [
  {
    id: 0,
    name: "Chispa",
    species: "Zorrito",
    trait: "Atrevido",
    short: "Busca embestidas y atajos",
    color: 0xff7724,
    hex: "#ff7724",
    scarf: 0x00baca,
    avatar: "avatar0.webp",
    botBias: { dash: 0.22, shop: 0.65, aggressive: 0.85, routeGreedy: 0.7 },
  },
  {
    id: 1,
    name: "Lila",
    species: "Conejita",
    trait: "Estratega",
    short: "Calcula rutas a la Piñata",
    color: 0xbc84fc,
    hex: "#bc84fc",
    scarf: 0xffbb00,
    avatar: "avatar1.webp",
    botBias: { dash: 0.14, shop: 0.9, aggressive: 0.45, routeGreedy: 0.96 },
  },
  {
    id: 2,
    name: "Pipo",
    species: "Ranita",
    trait: "Saltarín",
    short: "Ágil para esquivar y brincar",
    color: 0x73d960,
    hex: "#73d960",
    scarf: 0xff6717,
    avatar: "avatar2.webp",
    botBias: { dash: 0.16, shop: 0.6, aggressive: 0.55, routeGreedy: 0.78 },
  },
  {
    id: 3,
    name: "Mimo",
    species: "Pollito",
    trait: "Caótico",
    short: "Impredecible y muy travieso",
    color: 0xffce26,
    hex: "#ffce26",
    scarf: 0xf44c68,
    avatar: "avatar3.webp",
    botBias: { dash: 0.26, shop: 0.72, aggressive: 0.9, routeGreedy: 0.55 },
  },
];

export const names = CHARACTERS.map((c) => c.name);
export const colors = CHARACTERS.map((c) => c.color);

export const ITEMS = {
  turbo: {
    id: "turbo",
    name: "Dado Turbo +4",
    short: "Turbo +4",
    icon: "⚡",
    cost: 5,
    desc: "Suma +4 pasos garantizados a tu tirada.",
  },
  double: {
    id: "double",
    name: "Dado Doble",
    short: "2×🎲",
    icon: "🎲",
    cost: 7,
    desc: "Lanza dos dados a la vez (2 a 12 pasos).",
  },
  magnet: {
    id: "magnet",
    name: "Imán de Monedas",
    short: "Imán",
    icon: "🧲",
    cost: 6,
    desc: "Atrae hasta 3 monedas de cada rival cercano.",
  },
  rocket: {
    id: "rocket",
    name: "Cohete Bribón",
    short: "Cohete",
    icon: "🚀",
    cost: 8,
    desc: "Aturde al líder y le quita hasta 6 monedas.",
  },
};

export const ITEM_ORDER = ["turbo", "double", "magnet", "rocket"];

export const MINIGAMES = [
  {
    id: 0,
    name: "¡Rey del Tablón!",
    short: "Rey del Tablón",
    icon: "🥊",
    sky: 0x3ec2ff,
    duration: 22,
    summary:
      "La plataforma se encoge en dos oleadas. Embiste a tus rivales para lanzarlos al agua.",
    goal: "+4 por derribo · +1 cada 2 s arriba · −2 al caer",
  },
  {
    id: 1,
    name: "¡Piñata Explosiva!",
    short: "Piñata Explosiva",
    icon: "💣",
    sky: 0xff7b5c,
    duration: 22,
    summary:
      "Quien carga la Piñata-Bomba debe pasarla embistiendo o tocando a otro antes del estallido.",
    goal: "−4 al explotar · +3 para los sobrevivientes",
  },
  {
    id: 2,
    name: "¡Baldosas Locas!",
    short: "Baldosas Locas",
    icon: "🧱",
    sky: 0x5288ff,
    duration: 22,
    summary:
      "Las baldosas de talavera se agrietan y caen al pisarlas. Salta huecos y atrapa monedas.",
    goal: "+1 por segundo seco · +2 por moneda · −3 al caer",
  },
  {
    id: 3,
    name: "¡Fiebre de Piñatas!",
    short: "Fiebre de Piñatas",
    icon: "🪅",
    sky: 0xffb347,
    duration: 22,
    summary:
      "Embiste las piñatas colgantes para romperlas en lluvias de monedas (+1) y gemas (+3).",
    goal: "También sueltas monedas si te embisten",
  },
  {
    id: 4,
    name: "¡Lluvia de Barriles y Corona!",
    short: "Barriles y Corona",
    icon: "👑",
    sky: 0x676be8,
    duration: 22,
    summary:
      "Quédate dentro del círculo de la Corona y salta sobre los barriles que ruedan por el patio.",
    goal: "+2 por segundo en la Corona · Salta los barriles",
  },
];

export const MODES = [
  { id: "express", label: "Exprés", rounds: 1, starCost: 10, bonusStars: 1 },
  { id: "party", label: "Fiesta", rounds: 3, starCost: 15, bonusStars: 2 },
  {
    id: "verbena",
    label: "Gran Verbena",
    rounds: 6,
    starCost: 15,
    bonusStars: 2,
  },
  { id: "arcade", label: "Arcade", rounds: 0, starCost: 10, bonusStars: 0 },
];

export const DIFFICULTIES = [
  {
    id: "easy",
    label: "Relajado",
    speedMul: 0.76,
    dashMul: 0.55,
    reaction: 0.42,
    smartShop: 0.5,
  },
  {
    id: "normal",
    label: "Normal",
    speedMul: 0.9,
    dashMul: 0.85,
    reaction: 0.25,
    smartShop: 0.78,
  },
  {
    id: "fierce",
    label: "Feroz",
    speedMul: 1.02,
    dashMul: 1.15,
    reaction: 0.14,
    smartShop: 0.96,
  },
];

export const REWARDS = [12, 8, 5, 2];

export const TILE_TYPES = [
  { name: "Monedas", sym: "+", color: 0x198afe },
  { name: "Peligro", sym: "!", color: 0xf33a55 },
  { name: "Suerte", sym: "?", color: 0x3ec973 },
  { name: "Tienda", sym: "◆", color: 0xff8630 },
  { name: "Duelo", sym: "⚔", color: 0x9c4ce5 },
  { name: "Verbena", sym: "✿", color: 0xf84fa4 },
  { name: "Estrella", sym: "★", color: 0xffc000 },
  { name: "Trampolín", sym: "»", color: 0x14becb },
];
