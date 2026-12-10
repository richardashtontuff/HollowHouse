import { ITEM_DEFS } from './levelData';
import { EscapeLocksState, GamePhase, ItemId } from './types';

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
      ? 'STEP 1/2: Carry the Breaker Fuse downstairs to the Cellar Breaker Panel and press [E].'
      : 'STEP 1/2: Upstairs, search the Master Bedroom Dresser for the Breaker Fuse.';
  }

  const { escapeLocks } = progress;
  if (!escapeLocks.planksRemoved) {
    if (hasItem('crowbar')) {
      return 'ESCAPE 1/4: At the Front Door, press [E] with the Crowbar to remove the planks.';
    }
    if (!doorUnlocked('door_attic')) {
      if (hasItem('wire_cutters')) {
        return 'ESCAPE 1/4: Use Wire Cutters on the Attic Door, then search the Attic Chest for a Crowbar.';
      }
      if (!doorUnlocked('door_study')) {
        if (hasItem('study_key')) {
          return 'ESCAPE 1/4: Use the Study Key on the locked Study Door to reach the Wire Cutters.';
        }
        return containerOpened('cont_kitchen_cab')
          ? 'ESCAPE 1/4: Pick up the Study Key from the open Kitchen Counter Drawer.'
          : 'ESCAPE 1/4: Search the Kitchen Counter Drawer for the Study Key; unlock the Study.';
      }
      return containerOpened('cont_study_desk')
        ? 'ESCAPE 1/4: Pick up the Wire Cutters from the open Study Workbench Drawer.'
        : 'ESCAPE 1/4: Search the Study Workbench Drawer for Wire Cutters.';
    }
    return containerOpened('cont_attic_crate')
      ? 'ESCAPE 1/4: Pick up the Crowbar from the open Attic Storage Chest.'
      : 'ESCAPE 1/4: Search the Attic Storage Chest for a Crowbar.';
  }

  if (!escapeLocks.wireCut) {
    if (hasItem('wire_cutters')) {
      return 'ESCAPE 2/4: At the Front Door, press [E] with Wire Cutters to cut the alarm wire.';
    }
    if (!doorUnlocked('door_study')) {
      if (hasItem('study_key')) {
        return 'ESCAPE 2/4: Use the Study Key on the locked Study Door to reach the Wire Cutters.';
      }
      return containerOpened('cont_kitchen_cab')
        ? 'ESCAPE 2/4: Pick up the Study Key from the open Kitchen Counter Drawer.'
        : 'ESCAPE 2/4: Search the Kitchen Counter Drawer for the Study Key; unlock the Study.';
    }
    return containerOpened('cont_study_desk')
      ? 'ESCAPE 2/4: Pick up the Wire Cutters from the open Study Workbench Drawer.'
      : 'ESCAPE 2/4: Search the Study Workbench Drawer for Wire Cutters.';
  }

  if (!escapeLocks.padlockOpened) {
    return hasItem('padlock_key')
      ? 'ESCAPE 3/4: At the Front Door, press [E] with the Padlock Key to unlock the padlock.'
      : containerOpened('cont_cellar_chest')
        ? 'ESCAPE 3/4: Pick up the Padlock Key from the open Cellar Supply Chest.'
        : 'ESCAPE 3/4: Search the Cellar Supply Chest for the Padlock Key.';
  }

  if (!escapeLocks.deadboltOpened) {
    if (hasItem('master_key')) {
      return 'ESCAPE 4/4: At the Front Door, press [E] with the Master Key to open the deadbolt.';
    }
    if (!hasItem('screwdriver')) {
      return containerOpened('cont_parlor_chest')
        ? 'ESCAPE 4/4: Pick up the Screwdriver from the open Parlor Chest.'
        : 'ESCAPE 4/4: Search the Parlor Chest for a Screwdriver; use it on the Upper Gallery Wall Vent.';
    }
    if (!containerOpened('cont_upper_vent')) {
      return 'ESCAPE 4/4: Use the Screwdriver to open the Upper Gallery Wall Vent and take the Safe Key.';
    }
    if (!hasItem('safe_key')) {
      return 'ESCAPE 4/4: Pick up the Safe Key from the open Upper Gallery Wall Vent.';
    }
    if (!containerOpened('cont_study_safe')) {
      return 'ESCAPE 4/4: Use the Safe Key on the Study Iron Safe to find the Master Key.';
    }
    return 'ESCAPE 4/4: Take the Master Key from the open Study Iron Safe, then return to the Front Door.';
  }

  return 'All four locks and cellar power are cleared — press [E] at the Front Door to escape.';
}
