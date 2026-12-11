import type { ID } from '@finken/domain/types';
import { useAppState } from '../data/hooks';
import type { SpaceRole } from '../data/storage';

const CAN: Record<SpaceRole, string> = { owner: 'Owner', editor: 'Can edit', accountant: 'Accountant', viewer: 'Can view' };

/**
 * How a Space is shared, in a few words, for the switcher, the Spaces list and
 * Home: "Shared by Sara · Can edit" for the person it was shared with, and
 * "Shared with 2 people" for the person who shared it. Null when it is not shared.
 */
export function useSharingNote(spaceId: ID | null | undefined): string | null {
  const { roles, sharing } = useAppState();
  if (!spaceId) return null;
  const role = roles[spaceId] ?? 'owner';
  const info = sharing[spaceId];
  if (role !== 'owner') return `Shared by ${info?.owner ?? 'its owner'} · ${CAN[role]}`;
  if (!info) return null;
  const others = info.people - 1;
  return `Shared with ${others} ${others === 1 ? 'person' : 'people'}`;
}
