export type GiftFamily =
  | 'Flame'
  | 'Ceramic'
  | 'Astral'
  | 'Dessert'
  | 'Photo'
  | 'Wind'
  | 'Spinner'
  | 'Star';

export type GiftAffinityMood = 'loved' | 'neutral' | 'disliked';

export interface GiftItem {
  id: string;
  name: string;
  itemId: number;
  rarity: 3 | 4 | 5;
  family: GiftFamily;
  familyName: string;
  baseExp: number;
  description: string;
  lovedByCharacterIds: number[];
  hatedByCharacterIds: number[];
  imageUrl: string;
  fallbackUrl?: any;
}

export const GIFT_FAMILIES: Record<
  GiftFamily,
  {
    label: string;
    icon: string;
    description: string;
    lovedCharIds: number[];
    hatedCharIds: number[];
  }
> = {
  Flame: {
    label: 'Flame & Candle',
    icon: 'Flame',
    description: 'Aromatic candles, blazing honeypots, and warm thermal wings.',
    lovedCharIds: [108, 110, 112, 114, 120, 126, 127, 132, 143, 144, 149, 156, 161, 162],
    hatedCharIds: [121, 125, 134, 137, 157],
  },
  Ceramic: {
    label: 'Ceramic & Potion',
    icon: 'Coffee',
    description: 'Blossom porcelain cups, gilded bowls, and mystic alchemy kettles.',
    lovedCharIds: [108, 110, 113, 117, 119, 121, 125, 133, 134, 137, 139, 140, 144, 145, 150, 156, 159, 160],
    hatedCharIds: [114, 141, 142],
  },
  Astral: {
    label: 'Astral & Celestial',
    icon: 'Moon',
    description: 'Moonlit companions, starlight eclipses, and miniature cosmic spheres.',
    lovedCharIds: [111, 113, 115, 121, 123, 125, 126, 132, 134, 140, 155, 159, 161, 162],
    hatedCharIds: [135, 158, 166],
  },
  Dessert: {
    label: 'Dessert & Ice',
    icon: 'IceCream',
    description: 'Sweet Ice Furry, fragrant iced delights, and shaved glacial fruits.',
    lovedCharIds: [111, 114, 115, 116, 117, 119, 121, 123, 130, 133, 139, 141, 142, 143, 147, 158, 162, 166],
    hatedCharIds: [155],
  },
  Photo: {
    label: 'Photo & Media',
    icon: 'Camera',
    description: 'Card photo capturers, reflective twin mirrors, and precision lenses.',
    lovedCharIds: [103, 115, 118, 132, 134, 135, 137, 141, 142, 156, 157, 159, 161, 166],
    hatedCharIds: [133, 143],
  },
  Wind: {
    label: 'Wind & Blower',
    icon: 'Wind',
    description: 'Portable, exquisite, and deluxe turbine blowers for refreshing drafts.',
    lovedCharIds: [110, 116, 120, 125, 130, 135, 137, 139, 145, 155, 157, 158, 160],
    hatedCharIds: [115, 132, 149, 159, 162],
  },
  Spinner: {
    label: 'Wind Spinner',
    icon: 'Fan',
    description: 'Whispering, chilling, and blazing wind spinners for beating the heat.',
    lovedCharIds: [107, 112, 118, 119, 127, 130, 133, 143, 144, 149, 150, 155, 157, 160],
    hatedCharIds: [140, 145, 156, 161],
  },
  Star: {
    label: 'Star & Stage',
    icon: 'Sparkles',
    description: 'Stage badges, emerging broadcast awards, and shining trophies.',
    lovedCharIds: [103, 107, 114, 135, 140, 141, 142, 145, 147, 149, 158, 166],
    hatedCharIds: [110, 119, 130, 139, 144],
  },
};

function makeGift(
  id: string,
  name: string,
  itemId: number,
  rarity: 3 | 4 | 5,
  family: GiftFamily,
  description: string
): GiftItem {
  const baseExp = rarity === 5 ? 2000 : rarity === 4 ? 500 : 150;
  const meta = GIFT_FAMILIES[family];
  return {
    id,
    name,
    itemId,
    rarity,
    family,
    familyName: meta.label,
    baseExp,
    description,
    lovedByCharacterIds: meta.lovedCharIds,
    hatedByCharacterIds: meta.hatedCharIds,
    imageUrl: `/gifts/item_${itemId}.webp`,
  };
}

// Gift descriptions are based on English game item data (EN/language/en_US/Item.json in Hiro420/StellaSoraData).
export const STELLA_SORA_GIFTS: GiftItem[] = [
  // ==========================================
  // 5★ DELUXE GIFTS (EXQUISITE - BASE 2,000 EXP)
  // Loved: 3,000 EXP (+50%) • Hated: 1,600 EXP (-20%)
  // ==========================================
  makeGift(
    'sweet-ice-furry',
    'Sweet Ice Furry',
    33073,
    5,
    'Dessert',
    "I've finally asked you out. The 'Buy One, Get One Half Off' deal was just my excuse. My favorite flavor? Same as yours!"
  ),
  makeGift(
    'mystic-potion-kettle',
    'Mystic Potion Kettle',
    33083,
    5,
    'Ceramic',
    "It looks like glass, but an unusual material lets this energy-filled kettle survive harsh conditions. Its maker decides whether to brew a remedy or a poison."
  ),
  makeGift(
    'fiery-honeypot',
    'Fiery Honeypot',
    33013,
    5,
    'Flame',
    "This high-powered Artifact can ward off Wilds beasts. Nova bans it on public transportation, but Trekkers, chefs and acrobats still prize it."
  ),
  makeGift(
    'cosmic-form',
    'Cosmic Form',
    33063,
    5,
    'Astral',
    "A piece of cosmic wisdom from the Starry Tyrant, shaped into something scholars can finally hold."
  ),
  makeGift(
    'ultra-precision-photo-capturer',
    'Ultra-Precision Photo Capturer',
    33023,
    5,
    'Photo',
    "A Photographist’s dream: freeze faraway moments on film. Then again, maybe the fact that they pass is what makes them worth remembering."
  ),
  makeGift(
    'deluxe-blower',
    'Deluxe Blower',
    33033,
    5,
    'Wind',
    "A lavish Artifact found in the dressing rooms of nobles and celebrities, often displayed as a status symbol rather than used."
  ),
  makeGift(
    'blazing-wind-spinner',
    'Blazing Wind Spinner',
    33043,
    5,
    'Spinner',
    "A heat-beating Artifact that pivots to send cool air in every direction, a welcome relief during Nova’s scorching summers."
  ),
  makeGift(
    'shining-star',
    'Shining Star',
    33053,
    5,
    'Star',
    "Even after you become a star, someone in the crowd will still be cheering for you, hoping you’ll catch their eye."
  ),

  // ==========================================
  // 4★ RARE GIFTS (RARE - BASE 500 EXP)
  // Loved: 750 EXP (+50%) • Hated: 400 EXP (-20%)
  // ==========================================
  makeGift(
    'porcelain-cup',
    'Blossom Porcelain Cup',
    33082,
    4,
    'Ceramic',
    "A cherished white porcelain heirloom decorated with blue blossoms. The Loong brings it out to serve tea to honored guests."
  ),
  makeGift(
    'moonlit-companion',
    'Moonlit Companion',
    33062,
    4,
    'Astral',
    "A little moon to keep you company at home. The mysterious light of the night reflects both the day and the people watching it."
  ),
  makeGift(
    'blazing-wings',
    'Blazing Wings',
    33012,
    4,
    'Flame',
    "Directional nozzles make this Artifact ideal for cooking. Even out in the Wilds, you can grill a meat patty that tastes like home."
  ),
  makeGift(
    'fragrant-ice-delight',
    'Fragrant Ice Delight',
    33072,
    4,
    'Dessert',
    "Passing an ice cream shop on a lazy afternoon makes the narrator imagine coming back to share something sweet with you."
  ),
  makeGift(
    'reflective-photo-capturer',
    'Reflective Photo Capturer',
    33022,
    4,
    'Photo',
    "Painters first worried this Artifact would replace them. Some eventually embraced it and founded the profession of Photographist."
  ),
  makeGift(
    'exquisite-blower',
    'Exquisite Blower',
    33032,
    4,
    'Wind',
    "Precise heat and speed settings help protect hair. The upgraded dryer turns the end of a bath into a small luxury."
  ),
  makeGift(
    'chilling-wind-spinner',
    'Chilling Wind Spinner',
    33042,
    4,
    'Spinner',
    "A powerful cooling Artifact that makes hot days more bearable, though its size and weight make it awkward to carry."
  ),
  makeGift(
    'emerging-talent',
    'Emerging Talent',
    33052,
    4,
    'Star',
    "An up-and-coming performer already has the spark of a star, and makes sure everyone in the audience feels seen."
  ),

  // ==========================================
  // 3★ COMMON GIFTS (COMMON - BASE 150 EXP)
  // Loved: 225 EXP (+50%) • Hated: 120 EXP (-20%)
  // ==========================================
  makeGift(
    'love-candle',
    'Love Candle',
    33011,
    3,
    'Flame',
    "A quick-lighting Artifact handy for Trekkers in the Wilds. Keep it out of dense forests."
  ),
  makeGift(
    'gilded-ceramic-bowl',
    'Gilded Ceramic Bowl',
    33081,
    3,
    'Ceramic',
    "Leave food in this bowl at your doorstep and it may attract purring mystical beasts. The tastier the food, the more likely they are to knock it over."
  ),
  makeGift(
    'star-eclipse',
    'Star Eclipse',
    33061,
    3,
    'Astral',
    "Set it beside your bed and, according to legend, the stars will follow you into your dreams."
  ),
  makeGift(
    'chill-crushed-ice',
    'Chill Crushed Ice',
    33071,
    3,
    'Dessert',
    "A bowl of crushed ice to cool down on a sweltering summer day."
  ),
  makeGift(
    'card-capturer',
    'Card Capturer',
    33021,
    3,
    'Photo',
    "The camera Artifact opened new possibilities for artists. Some still worry a photograph captures a piece of the subject’s soul."
  ),
  makeGift(
    'portable-blower',
    'Portable Blower',
    33031,
    3,
    'Wind',
    "A staple in the Shop and popular with Trekkers. Before it, people dried their hair with magic or by sitting somewhere warm."
  ),
  makeGift(
    'whisper-wind-spinner',
    'Whisper Wind Spinner',
    33041,
    3,
    'Spinner',
    "Small and easy to carry, this basic fan offers only a modest bit of cooling."
  ),
  makeGift(
    'rising-star',
    'Rising Star',
    33051,
    3,
    'Star',
    "Press the button for a burst of warm, colorful light. Made to cheer on your favorite at a live performance."
  ),
];

/**
 * Checks if a gift is loved by a given Trekker character ID
 */
export function isGiftLovedBy(gift: GiftItem, characterId: number): boolean {
  return gift.lovedByCharacterIds.includes(characterId);
}

/**
 * Checks if a gift is hated/disliked by a given Trekker character ID
 */
export function isGiftHatedBy(gift: GiftItem, characterId: number): boolean {
  return gift.hatedByCharacterIds.includes(characterId);
}

/**
 * Gets the affinity mood for a gift and character:
 * - 'loved': +50% EXP (Yellow smiling face)
 * - 'disliked': -20% EXP (Gray face)
 * - 'neutral': Standard 1x EXP (Green face)
 */
export function getGiftAffinityMood(
  gift: GiftItem,
  characterId: number
): GiftAffinityMood {
  if (isGiftLovedBy(gift, characterId)) return 'loved';
  if (isGiftHatedBy(gift, characterId)) return 'disliked';
  return 'neutral';
}

/**
 * Gets effective affinity EXP for a gift considering character preference and loved override
 */
export function getGiftEffectiveExp(
  gift: GiftItem,
  characterId: number,
  forceLoved = false
): number {
  if (forceLoved || isGiftLovedBy(gift, characterId)) {
    return Math.round(gift.baseExp * 1.5);
  }
  if (isGiftHatedBy(gift, characterId)) {
    return Math.round(gift.baseExp * 0.8);
  }
  return gift.baseExp;
}

/**
 * Returns the favorite gift families for a given Trekker
 */
export function getCharacterFavoriteFamilies(characterId: number): GiftFamily[] {
  const families: GiftFamily[] = [];
  for (const [familyKey, data] of Object.entries(GIFT_FAMILIES)) {
    if (data.lovedCharIds.includes(characterId)) {
      families.push(familyKey as GiftFamily);
    }
  }
  return families;
}

// Use the strongest favorite for bulk EXP, then the smallest favorite that covers
// the last gap. This keeps the number of added gifts as low as possible.
export function getFavoriteGiftTopUp(characterId: number, remainingExp: number): Record<string, number> {
  if (remainingExp <= 0) return {};
  const favorites = STELLA_SORA_GIFTS
    .filter((gift) => isGiftLovedBy(gift, characterId))
    .map((gift) => ({ id: gift.id, exp: getGiftEffectiveExp(gift, characterId) }));
  if (favorites.length === 0) return {};

  const strongest = favorites.reduce((best, gift) => gift.exp > best.exp ? gift : best);
  const bulkCount = Math.ceil(remainingExp / strongest.exp) - 1;
  const lastGap = remainingExp - bulkCount * strongest.exp;
  const last = favorites.reduce(
    (best, gift) => gift.exp >= lastGap && gift.exp < best.exp ? gift : best,
    strongest,
  );
  const additions: Record<string, number> = bulkCount > 0 ? { [strongest.id]: bulkCount } : {};
  additions[last.id] = (additions[last.id] ?? 0) + 1;
  return additions;
}
