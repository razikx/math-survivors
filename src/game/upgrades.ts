import type { ShipId } from '../storage/storage';
import { SHIPS, type UpgradeId } from './config';

export interface UpgradeDefinition {
  id: UpgradeId;
  label: string;
  evolvedLabel: string | null;
  accentHex: string;
  maxLevel: number;
}

export interface UpgradeOption {
  id: UpgradeId;
  label: string;
  accentHex: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: number;
  isEvolution: boolean;
}

export type WeaponLoadout = Record<UpgradeId, number>;

export const UPGRADE_CATALOG: Record<UpgradeId, UpgradeDefinition> = {
  plasma: {
    id: 'plasma',
    label: 'Twin Plasma',
    evolvedLabel: 'Hyperion Beam',
    accentHex: '#22D3EE',
    maxLevel: 3,
  },
  missiles: {
    id: 'missiles',
    label: 'Star Missiles',
    evolvedLabel: 'Meteor Barrage',
    accentHex: '#FB923C',
    maxLevel: 3,
  },
  drones: {
    id: 'drones',
    label: 'Shield Drones',
    evolvedLabel: 'Starfire Swarm',
    accentHex: '#38BDF8',
    maxLevel: 3,
  },
  lightning: {
    id: 'lightning',
    label: 'Chain Arc',
    evolvedLabel: 'Storm Conduit',
    accentHex: '#A78BFA',
    maxLevel: 3,
  },
  nova: {
    id: 'nova',
    label: 'Nova Pulse',
    evolvedLabel: 'Supernova Ring',
    accentHex: '#F472B6',
    maxLevel: 3,
  },
  support: {
    id: 'support',
    label: 'Star Magnet',
    evolvedLabel: null,
    accentHex: '#34D399',
    maxLevel: 3,
  },
};

export const UPGRADE_IDS: readonly UpgradeId[] = [
  'plasma',
  'missiles',
  'drones',
  'lightning',
  'nova',
  'support',
];

export function createInitialLoadout(shipId: ShipId): WeaponLoadout {
  const starter = SHIPS[shipId].starterWeapon;
  return {
    plasma: starter === 'plasma' ? 1 : 0,
    missiles: 0,
    drones: starter === 'drones' ? 1 : 0,
    lightning: 0,
    nova: 0,
    support: 0,
  };
}

export function rollUpgradeOptions(
  loadout: WeaponLoadout,
  shields: number,
  maxShields: number,
  rng: () => number = Math.random,
): UpgradeOption[] {
  const eligible: UpgradeOption[] = [];

  for (let i = 0; i < UPGRADE_IDS.length; i += 1) {
    const id = UPGRADE_IDS[i];
    const def = UPGRADE_CATALOG[id];
    const cur = loadout[id];
    if (cur < def.maxLevel) {
      const next = cur + 1;
      const isEvolution = next === def.maxLevel && def.evolvedLabel !== null;
      eligible.push({
        id,
        label: isEvolution && def.evolvedLabel ? def.evolvedLabel : def.label,
        accentHex: def.accentHex,
        currentLevel: cur,
        nextLevel: next,
        maxLevel: def.maxLevel,
        isEvolution,
      });
    } else if (id === 'support' && shields < maxShields) {
      eligible.push({
        id: 'support',
        label: 'Shield Boost',
        accentHex: def.accentHex,
        currentLevel: cur,
        nextLevel: cur,
        maxLevel: def.maxLevel,
        isEvolution: false,
      });
    }
  }

  // Fallback when all upgrades are maxed
  if (eligible.length === 0) {
    return [
      {
        id: 'support',
        label: 'Shield Boost',
        accentHex: UPGRADE_CATALOG.support.accentHex,
        currentLevel: 3,
        nextLevel: 3,
        maxLevel: 3,
        isEvolution: false,
      },
    ];
  }

  // Prioritize any Lv3 evolution candidate, then shuffle the rest deterministically.
  const copy = eligible.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }

  copy.sort((a, b) => (a.isEvolution === b.isEvolution ? 0 : a.isEvolution ? -1 : 1));
  return copy.slice(0, Math.min(3, copy.length));
}

export function applyUpgradeToLoadout(
  loadout: WeaponLoadout,
  id: UpgradeId,
): {
  nextLoadout: WeaponLoadout;
  evolvedName: string | null;
  restoreShield: boolean;
} {
  const def = UPGRADE_CATALOG[id];
  const prev = loadout[id];
  const next = Math.min(def.maxLevel, prev + 1);
  const nextLoadout: WeaponLoadout = {
    ...loadout,
    [id]: next,
  };
  const evolvedName =
    prev < def.maxLevel && next === def.maxLevel && def.evolvedLabel ? def.evolvedLabel : null;

  return {
    nextLoadout,
    evolvedName,
    restoreShield: id === 'support',
  };
}
