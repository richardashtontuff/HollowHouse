import { INITIAL_RELIC_PICKUPS, ITEM_DEFS } from './levelData';
import {
  BonusChallengesState,
  EscapeLocksState,
  GamePhase,
  GrannyBehaviorState,
  ItemId,
  RunRank,
} from './types';

/** Whether real-time gameplay systems should advance this frame. */
export function isGameplayActive(phase: GamePhase, mapOpen: boolean): boolean {
  return phase === 'playing' && !mapOpen;
}

/** Flashlight battery only drains while active gameplay is advancing. */
export function shouldDrainFlashlightBattery(
  phase: GamePhase,
  mapOpen: boolean,
  flashlightOn: boolean,
): boolean {
  return isGameplayActive(phase, mapOpen) && flashlightOn;
}

/** Only explicitly designated decoys can be thrown. */
export function canThrowItem(itemId: ItemId | null): boolean {
  return itemId !== null && ITEM_DEFS[itemId].isDecoy;
}

export interface ObjectiveProgress {
  trapped: boolean;
  powerRestored: boolean;
  boilerPressurized?: boolean;
  belfryChimed?: boolean;
  inventory: readonly (ItemId | null)[];
  escapeLocks: EscapeLocksState;
  unlockedDoorIds: readonly string[];
  openedContainerIds: readonly string[];
}

/** A concise, actionable next step for the current escape objective. */
export function getObjectiveHint(progress: ObjectiveProgress): string {
  const hasItem = (id: ItemId) => progress.inventory.includes(id);
  const doorUnlocked = (id: string) => progress.unlockedDoorIds.includes(id);
  const containerOpened = (id: string) => progress.openedContainerIds.includes(id);

  if (progress.trapped) {
    return 'Mash [E] or [Space] to pry free from the Bear Trap!';
  }

  if (!progress.powerRestored) {
    return hasItem('breaker_fuse')
      ? 'ACT I (Power): Carry the Breaker Fuse downstairs to the Cellar Breaker Panel and press [E].'
      : 'ACT I (Power): Upstairs, search the Master Bedroom Dresser for the Breaker Fuse.';
  }

  const boilerDone = progress.boilerPressurized ?? true;
  const belfryDone = progress.belfryChimed ?? true;

  if (!boilerDone) {
    if (hasItem('valve_wheel')) {
      return 'ACT II (Boiler): Carry the Valve Wheel into the Basement East Boiler Vault and press [E].';
    }
    if (!doorUnlocked('door_library')) {
      if (hasItem('library_key')) {
        return 'ACT II (Boiler): Carry the Library Key to the North Cloister West Door to unlock the Archive Library.';
      }
      return containerOpened('cont_pantry_cupboard')
        ? 'ACT II (Boiler): Take the Library Key from the open Servant Pantry Cupboard.'
        : 'ACT II (Boiler): East of the Kitchen, search the Servant Pantry Cupboard for the Library Key.';
    }
    return containerOpened('cont_library_desk')
      ? 'ACT II (Boiler): Take the Valve Wheel from the open Archive Library Desk.'
      : 'ACT II (Boiler): Search the Archive Library Desk for the Brass Valve Wheel.';
  }

  if (!belfryDone) {
    return 'ACT III (Belfry): Climb to the Upper East Belfry Tower and toll the Chime Bells [E] to break the Front Door Seal.';
  }

  const { escapeLocks } = progress;
  if (!escapeLocks.planksRemoved) {
    if (hasItem('crowbar')) {
      return 'ESCAPE 1/5: At the Front Door, press [E] with the Crowbar to remove the planks.';
    }
    if (!doorUnlocked('door_attic')) {
      if (hasItem('wire_cutters')) {
        return 'ESCAPE 1/5: Use Wire Cutters on the Attic Door, then search the Attic Chest for a Crowbar.';
      }
      if (!doorUnlocked('door_study')) {
        if (hasItem('study_key')) {
          return 'ESCAPE 1/5: Use the Study Key on the locked Study Door to reach the Wire Cutters.';
        }
        return containerOpened('cont_kitchen_cab')
          ? 'ESCAPE 1/5: Pick up the Study Key from the open Kitchen Counter Drawer.'
          : 'ESCAPE 1/5: Search the Kitchen Counter Drawer for the Study Key; unlock the Study.';
      }
      return containerOpened('cont_study_desk')
        ? 'ESCAPE 1/5: Pick up the Wire Cutters from the open Study Workbench Drawer.'
        : 'ESCAPE 1/5: Search the Study Workbench Drawer for Wire Cutters.';
    }
    return containerOpened('cont_attic_crate')
      ? 'ESCAPE 1/5: Pick up the Crowbar from the open Attic Storage Chest.'
      : 'ESCAPE 1/5: Search the Attic Storage Chest for a Crowbar.';
  }

  if (!escapeLocks.wireCut) {
    if (hasItem('wire_cutters')) {
      return 'ESCAPE 2/5: At the Front Door, press [E] with Wire Cutters to cut the alarm wire.';
    }
    if (!doorUnlocked('door_study')) {
      if (hasItem('study_key')) {
        return 'ESCAPE 2/5: Use the Study Key on the locked Study Door to reach the Wire Cutters.';
      }
      return containerOpened('cont_kitchen_cab')
        ? 'ESCAPE 2/5: Pick up the Study Key from the open Kitchen Counter Drawer.'
        : 'ESCAPE 2/5: Search the Kitchen Counter Drawer for the Study Key; unlock the Study.';
    }
    return containerOpened('cont_study_desk')
      ? 'ESCAPE 2/5: Pick up the Wire Cutters from the open Study Workbench Drawer.'
      : 'ESCAPE 2/5: Search the Study Workbench Drawer for Wire Cutters.';
  }

  if (!escapeLocks.padlockOpened) {
    return hasItem('padlock_key')
      ? 'ESCAPE 3/5: At the Front Door, press [E] with the Padlock Key to unlock the padlock.'
      : containerOpened('cont_cellar_chest')
        ? 'ESCAPE 3/5: Pick up the Padlock Key from the open Cellar Supply Chest.'
        : 'ESCAPE 3/5: Search the Cellar Supply Chest for the Padlock Key.';
  }

  if (!escapeLocks.deadboltOpened) {
    if (hasItem('master_key')) {
      return 'ESCAPE 4/5: At the Front Door, press [E] with the Master Key to open the deadbolt.';
    }
    if (!hasItem('screwdriver')) {
      return containerOpened('cont_parlor_chest')
        ? 'ESCAPE 4/5: Pick up the Screwdriver from the open Parlor Chest.'
        : 'ESCAPE 4/5: Search the Parlor Chest for a Screwdriver; use it on the Upper Gallery Wall Vent.';
    }
    if (!containerOpened('cont_upper_vent')) {
      return 'ESCAPE 4/5: Use the Screwdriver to open the Upper Gallery Wall Vent and take the Safe Key.';
    }
    if (!hasItem('safe_key')) {
      return 'ESCAPE 4/5: Pick up the Safe Key from the open Upper Gallery Wall Vent.';
    }
    if (!containerOpened('cont_study_safe')) {
      return 'ESCAPE 4/5: Use the Safe Key on the Study Iron Safe to find the Master Key.';
    }
    return 'ESCAPE 4/5: Take the Master Key from the open Study Iron Safe, then return to the Front Door.';
  }

  if (!escapeLocks.latchOpened) {
    if (hasItem('latch_key')) {
      return 'ESCAPE 5/5: At the Front Door, press [E] with the Sanctum Latch Key to open the Sanctum Latch.';
    }
    if (!hasItem('clock_key') && !containerOpened('cont_grandfather_clock')) {
      if (!doorUnlocked('door_attic')) {
        return hasItem('wire_cutters')
          ? 'ESCAPE 5/5: Use Wire Cutters on the Attic Door, then inspect the Attic Vitrine Case for the Clockwork Key.'
          : 'ESCAPE 5/5: Unlock the Attic Trophy Room to claim the Clockwork Key from the Vitrine Case.';
      }
      return containerOpened('cont_attic_display')
        ? 'ESCAPE 5/5: Take the Clockwork Key from the open Attic Vitrine Case.'
        : 'ESCAPE 5/5: Search the Attic Vitrine Case for the Clockwork Key.';
    }
    if (!containerOpened('cont_grandfather_clock')) {
      return 'ESCAPE 5/5: Use the Clockwork Key on the Parlor Grandfather Clock to recover the Sanctum Latch Key.';
    }
    return 'ESCAPE 5/5: Take the Sanctum Latch Key from the open Parlor Grandfather Clock, then return to the Front Door.';
  }

  return 'Power, boiler, belfry seal, and all five locks are cleared — press [E] at the Front Door to escape.';
}

/**
 * Normalizes Granny proximity and alertness into a 0..1 threat intensity
 * driving JAWS score tension, electrical flicker, and strobe terror.
 */
export function computeProximityThreat(
  distance: number,
  behavior: GrannyBehaviorState,
): number {
  if (behavior === 'stunned') return 0;
  const clampedDist = Math.max(0.5, distance);
  const prox = Math.max(0, Math.min(1, (14.0 - clampedDist) / 11.5));
  let behaviorBoost = 0;
  if (behavior === 'chase') behaviorBoost = 0.28;
  else if (behavior === 'windup' || behavior === 'attack') behaviorBoost = 0.42;
  else if (behavior === 'investigate') behaviorBoost = 0.12;
  return Math.max(0, Math.min(1, prox * 0.85 + behaviorBoost * (prox > 0.05 ? 1 : 0.45)));
}

export interface JumpScareCheckParams {
  elapsed: number;
  lastScareTime: number;
  distance: number;
  behavior: GrannyBehaviorState;
  playerHidden: boolean;
  spottedNow: boolean;
  prevSpotted: boolean;
  randomValue?: number;
}

/**
 * Decides whether a random close-range horror sting + jumpscare flash fires.
 */
export function shouldTriggerProximityJumpScare(params: JumpScareCheckParams): boolean {
  if (params.behavior === 'stunned' || params.playerHidden) return false;
  if (params.elapsed - params.lastScareTime < 14.0) return false;

  // Immediate ambush sting when Granny suddenly locks onto the player up close
  if (params.spottedNow && !params.prevSpotted && params.distance <= 8.5) {
    return true;
  }

  // Random horror stings while Granny stalks close by (< 6.8m)
  if (params.distance <= 6.8) {
    const roll = params.randomValue ?? Math.random();
    const threshold = params.distance <= 4.2 ? 0.34 : 0.14;
    return roll < threshold;
  }

  return false;
}

export function computeBonusChallenges(
  collectedRelicIds: readonly string[],
  timesSpotted: number,
  elapsedSeconds: number,
  day: number,
): BonusChallengesState {
  return {
    relicsCollected: collectedRelicIds.length,
    relicsTotal: INITIAL_RELIC_PICKUPS.length,
    collectedRelicIds: [...collectedRelicIds],
    ghostRunEligible: timesSpotted === 0,
    speedRunEligible: elapsedSeconds <= 300,
    nightOneEligible: day === 1,
  };
}

export function computeRunRank(
  outcome: 'escaped' | 'caught' | 'none',
  locksCleared: number,
  powerRestored: boolean,
  bonus: BonusChallengesState,
): RunRank {
  if (outcome !== 'escaped') {
    if (locksCleared >= 4 && powerRestored) return 'B';
    if (locksCleared >= 2 || powerRestored) return 'C';
    return 'C';
  }
  let bonusCount = 0;
  if (bonus.relicsCollected >= bonus.relicsTotal) bonusCount++;
  if (bonus.ghostRunEligible) bonusCount++;
  if (bonus.speedRunEligible) bonusCount++;
  if (bonus.nightOneEligible) bonusCount++;

  if (bonusCount >= 3 || (bonus.relicsCollected >= bonus.relicsTotal && bonus.ghostRunEligible)) {
    return 'S';
  }
  if (bonusCount >= 1 || bonus.relicsCollected >= 2) {
    return 'A';
  }
  return 'B';
}

