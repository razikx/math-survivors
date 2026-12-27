import type { ShipId } from '../storage/storage';
import { SHIPS, type UpgradeId } from './config';

export interface UpgradeDefinition {
  id: UpgradeId;
  label: string;
  evolvedLabel: string | null;
  accentHex: string;
  maxLevel: number;
  repeatable?: boolean;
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
  frost: {
    id: 'frost',
    label: 'Frost Beam',
    evolvedLabel: 'Absolute Zero',
    accentHex: '#38BDF8',
    maxLevel: 3,
  },
  magnet: {
    id: 'magnet',
    label: 'Star Magnet',
    evolvedLabel: 'Gravity Well',
    accentHex: '#FACC15',
    maxLevel: 3,
  },
  shield: {
    id: 'shield',
    label: 'Shield Recharge',
    evolvedLabel: null,
    accentHex: '#34D399',
    maxLevel: 1,
    repeatable: true,
  },
  boss_beam: {
    id: 'boss_beam',
    label: 'Mega Boss Beam',
    evolvedLabel: 'Solar Annihilator',
    accentHex: '#FB7185',
    maxLevel: 3,
  },
};

export const UPGRADE_IDS: readonly UpgradeId[] = [
  'plasma',
  'missiles',
  'drones',
  'lightning',
  'nova',
  'frost',
  'magnet',
  'shield',
  'boss_beam',
];

export function createInitialLoadout(shipId: ShipId): WeaponLoadout {
  const cfg = SHIPS[shipId];
  const loadout: WeaponLoadout = {
    plasma: 0,
    missiles: 0,
    drones: 0,
    lightning: 0,
    nova: 0,
    frost: 0,
    magnet: 0,
    shield: 0,
    boss_beam: 0,
  };
  loadout[cfg.starterWeapon] = 1;
  if (cfg.bonusStarterWeapon) {
    loadout[cfg.bonusStarterWeapon] = 1;
  }
  return loadout;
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
    if (def.repeatable) {
      if (shields < maxShields) {
        eligible.push({
          id,
          label: def.label,
          accentHex: def.accentHex,
          currentLevel: 0,
          nextLevel: 1,
          maxLevel: 1,
          isEvolution: false,
        });
      }
      continue;
    }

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
    }
  }

  // Fallback if every non-repeatable upgrade is maxed
  if (eligible.length === 0) {
    const shieldDef = UPGRADE_CATALOG.shield;
    return [
      {
        id: 'shield',
        label: shieldDef.label,
        accentHex: shieldDef.accentHex,
        currentLevel: 0,
        nextLevel: 1,
        maxLevel: 1,
        isEvolution: false,
      },
    ];
  }

  // Prioritize any ready Lv3 evolution so players feel the Super Weapon payoff
  const evolutions = eligible.filter((o) => o.isEvolution);
  const regular = eligible.filter((o) => !o.isEvolution);

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const picked: UpgradeOption[] = [];
  const shuffledEvo = shuffle(evolutions);
  const shuffledReg = shuffle(regular);

  if (shuffledEvo.length > 0) {
    picked.push(shuffledEvo[0]);
  }
  const rest = shuffle(shuffledEvo.slice(1).concat(shuffledReg));
  for (let i = 0; i < rest.length && picked.length < 3; i += 1) {
    picked.push(rest[i]);
  }

  return picked;
}

export function applyUpgradeToLoadout(
  loadout: WeaponLoadout,
  upgradeId: UpgradeId,
): { nextLoadout: WeaponLoadout; evolvedName: string | null; restoreShield: boolean } {
  const def = UPGRADE_CATALOG[upgradeId];
  const nextLoadout: WeaponLoadout = { ...loadout };

  if (upgradeId === 'shield') {
    return { nextLoadout, evolvedName: null, restoreShield: true };
  }

  const nextLevel = Math.min(def.maxLevel, nextLoadout[upgradeId] + 1);
  nextLoadout[upgradeId] = nextLevel;

  const evolvedName =
    nextLevel === def.maxLevel && def.evolvedLabel ? def.evolvedLabel : null;

  return { nextLoadout, evolvedName, restoreShield: false };
}
