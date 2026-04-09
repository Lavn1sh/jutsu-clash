/**
 * JutsuDatabase - Registry of all jutsus, elements, and sequence mappings
 * 
 * 5 elements × 3 jutsus each = 15 total jutsus
 * Each jutsu is a unique 3-gesture sequence
 * 
 * Elemental wheel: Fire > Wind > Lightning > Earth > Water > Fire
 */

import { GESTURES } from '../ai/gestureClassifier.js';

const G = GESTURES;

// Element definitions
export const ELEMENTS = {
  FIRE: 'fire',
  WATER: 'water',
  LIGHTNING: 'lightning',
  EARTH: 'earth',
  WIND: 'wind'
};

// Element colors for VFX
export const ELEMENT_COLORS = {
  [ELEMENTS.FIRE]: { primary: '#FF4500', secondary: '#FF8C00', glow: '#FF6347' },
  [ELEMENTS.WATER]: { primary: '#1E90FF', secondary: '#00CED1', glow: '#4169E1' },
  [ELEMENTS.LIGHTNING]: { primary: '#FFD700', secondary: '#FFFACD', glow: '#FFA500' },
  [ELEMENTS.EARTH]: { primary: '#8B4513', secondary: '#228B22', glow: '#6B8E23' },
  [ELEMENTS.WIND]: { primary: '#E0E0E0', secondary: '#B0E0E6', glow: '#87CEEB' }
};

// Element advantage matrix
// elementAdvantage[attacker][defender] = multiplier
export const ELEMENT_ADVANTAGE = {
  [ELEMENTS.FIRE]:      { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 0.5, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 1.5 },
  [ELEMENTS.WATER]:     { [ELEMENTS.FIRE]: 1.5, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 0.5, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 1.0 },
  [ELEMENTS.LIGHTNING]: { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 1.5, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 0.5, [ELEMENTS.WIND]: 1.0 },
  [ELEMENTS.EARTH]:     { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 1.5, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 0.5 },
  [ELEMENTS.WIND]:      { [ELEMENTS.FIRE]: 0.5, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 1.5, [ELEMENTS.WIND]: 1.0 }
};

// Jutsu definitions
const JUTSU_LIST = [
  // ===== FIRE JUTSUS =====
  {
    id: 'fireball',
    name: 'Fireball Jutsu',
    element: ELEMENTS.FIRE,
    sequence: [G.FIST, G.PALM, G.TWO_FINGERS],
    baseDamage: 22,
    chakraCost: 20,
    cooldown: 3000,
    description: 'A blazing ball of fire hurled at the opponent.',
    tier: 1
  },
  {
    id: 'fire_dragon',
    name: 'Fire Dragon Flame',
    element: ELEMENTS.FIRE,
    sequence: [G.PALM, G.FIST, G.THUMBS_UP],
    baseDamage: 35,
    chakraCost: 35,
    cooldown: 6000,
    description: 'A massive dragon of flame that engulfs the battlefield.',
    tier: 2
  },
  {
    id: 'phoenix_flower',
    name: 'Phoenix Flower Jutsu',
    element: ELEMENTS.FIRE,
    sequence: [G.TWO_FINGERS, G.POINT, G.FIST],
    baseDamage: 15,
    chakraCost: 12,
    cooldown: 2000,
    description: 'Multiple small fireballs that scatter toward the enemy.',
    tier: 1
  },

  // ===== WATER JUTSUS =====
  {
    id: 'water_dragon',
    name: 'Water Dragon Jutsu',
    element: ELEMENTS.WATER,
    sequence: [G.PALM, G.TWO_FINGERS, G.FIST],
    baseDamage: 30,
    chakraCost: 30,
    cooldown: 5000,
    description: 'A towering dragon of water crashes down on the enemy.',
    tier: 2
  },
  {
    id: 'water_bullet',
    name: 'Water Bullet',
    element: ELEMENTS.WATER,
    sequence: [G.FIST, G.POINT, G.PALM],
    baseDamage: 18,
    chakraCost: 15,
    cooldown: 2500,
    description: 'A high-pressure burst of water aimed at the foe.',
    tier: 1
  },
  {
    id: 'water_prison',
    name: 'Water Prison Jutsu',
    element: ELEMENTS.WATER,
    sequence: [G.THUMBS_UP, G.PALM, G.FIST],
    baseDamage: 12,
    chakraCost: 25,
    cooldown: 8000,
    description: 'Traps the opponent in a sphere of water, dealing damage over time.',
    tier: 2
  },

  // ===== LIGHTNING JUTSUS =====
  {
    id: 'lightning_bolt',
    name: 'Lightning Bolt',
    element: ELEMENTS.LIGHTNING,
    sequence: [G.POINT, G.TWO_FINGERS, G.PALM],
    baseDamage: 25,
    chakraCost: 22,
    cooldown: 3500,
    description: 'A crackling bolt of lightning strikes from above.',
    tier: 1
  },
  {
    id: 'chidori',
    name: 'Chidori',
    element: ELEMENTS.LIGHTNING,
    sequence: [G.FIST, G.TWO_FINGERS, G.POINT],
    baseDamage: 40,
    chakraCost: 40,
    cooldown: 8000,
    description: 'A devastating, concentrated blade of lightning chakra.',
    tier: 3
  },
  {
    id: 'lightning_net',
    name: 'Lightning Net',
    element: ELEMENTS.LIGHTNING,
    sequence: [G.THUMBS_UP, G.POINT, G.PALM],
    baseDamage: 16,
    chakraCost: 18,
    cooldown: 3000,
    description: 'An electrified net that shocks the opponent.',
    tier: 1
  },

  // ===== EARTH JUTSUS =====
  {
    id: 'earth_wall',
    name: 'Earth Wall',
    element: ELEMENTS.EARTH,
    sequence: [G.PALM, G.FIST, G.POINT],
    baseDamage: 14,
    chakraCost: 15,
    cooldown: 2500,
    description: 'A defensive wall of stone that crumbles into the enemy.',
    tier: 1
  },
  {
    id: 'rock_avalanche',
    name: 'Rock Avalanche',
    element: ELEMENTS.EARTH,
    sequence: [G.FIST, G.THUMBS_UP, G.FIST],
    baseDamage: 32,
    chakraCost: 32,
    cooldown: 6000,
    description: 'A cascade of massive boulders rains down on the opponent.',
    tier: 2
  },
  {
    id: 'earth_spear',
    name: 'Earth Spear',
    element: ELEMENTS.EARTH,
    sequence: [G.POINT, G.FIST, G.TWO_FINGERS],
    baseDamage: 20,
    chakraCost: 18,
    cooldown: 3000,
    description: 'Sharp spikes of stone erupt from below the enemy.',
    tier: 1
  },

  // ===== WIND JUTSUS =====
  {
    id: 'wind_blade',
    name: 'Wind Blade',
    element: ELEMENTS.WIND,
    sequence: [G.TWO_FINGERS, G.PALM, G.POINT],
    baseDamage: 20,
    chakraCost: 16,
    cooldown: 2500,
    description: 'Razor-sharp blades of wind slice through the air.',
    tier: 1
  },
  {
    id: 'hurricane',
    name: 'Great Hurricane',
    element: ELEMENTS.WIND,
    sequence: [G.PALM, G.THUMBS_UP, G.TWO_FINGERS],
    baseDamage: 28,
    chakraCost: 28,
    cooldown: 5000,
    description: 'A devastating tornado that tears through everything in its path.',
    tier: 2
  },
  {
    id: 'air_bullet',
    name: 'Air Bullet',
    element: ELEMENTS.WIND,
    sequence: [G.THUMBS_UP, G.FIST, G.POINT],
    baseDamage: 17,
    chakraCost: 14,
    cooldown: 2000,
    description: 'A compressed ball of air fired at high speed.',
    tier: 1
  }
];

export class JutsuDatabase {
  constructor() {
    // Build lookup maps
    this.jutsus = new Map();
    this.sequenceMap = new Map();
    
    for (const jutsu of JUTSU_LIST) {
      this.jutsus.set(jutsu.id, jutsu);
      const key = jutsu.sequence.join('→');
      this.sequenceMap.set(key, jutsu);
    }
  }

  /**
   * Find a jutsu by its gesture sequence
   * @param {string[]} sequence - Array of 3 gesture names
   * @returns {Object|null} The matched jutsu or null
   */
  findBySequence(sequence) {
    const key = sequence.join('→');
    return this.sequenceMap.get(key) || null;
  }

  /**
   * Get a jutsu by ID
   */
  getById(id) {
    return this.jutsus.get(id) || null;
  }

  /**
   * Get all jutsus for an element
   */
  getByElement(element) {
    return JUTSU_LIST.filter(j => j.element === element);
  }

  /**
   * Get all jutsus
   */
  getAll() {
    return [...JUTSU_LIST];
  }

  /**
   * Get elemental damage multiplier
   * @param {string} attackElement - Attacking jutsu's element
   * @param {string} defendElement - The element to check advantage against
   * @returns {number} Multiplier (0.5, 1.0, or 1.5)
   */
  getElementMultiplier(attackElement, defendElement) {
    if (!ELEMENT_ADVANTAGE[attackElement] || !ELEMENT_ADVANTAGE[attackElement][defendElement]) {
      return 1.0;
    }
    return ELEMENT_ADVANTAGE[attackElement][defendElement];
  }

  /**
   * Get element advantage description
   */
  getAdvantageDescription(attackElement, defendElement) {
    const mult = this.getElementMultiplier(attackElement, defendElement);
    if (mult > 1.0) return 'Super Effective!';
    if (mult < 1.0) return 'Not Very Effective...';
    return 'Normal';
  }

  /**
   * Pick a random jutsu (used by AI)
   */
  getRandomJutsu(element = null) {
    const pool = element ? this.getByElement(element) : JUTSU_LIST;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /**
   * Get all elements
   */
  static getElements() {
    return Object.values(ELEMENTS);
  }
}
