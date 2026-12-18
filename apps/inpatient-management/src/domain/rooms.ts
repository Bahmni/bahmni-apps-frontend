import type {
  AdmissionLocationDetail,
  AdmissionLocationLayout,
  BedLayoutItem,
  Room,
} from '../services/ward/models';

const nameCollator = (locale?: string) =>
  new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });

/** Sorted copy by name: numeric, case-insensitive, locale-aware (`'2'` before `'10'`, FR-DATA-005/040). */
export const sortByName = <T extends { name: string }>(
  items: T[],
  locale?: string,
): T[] => {
  const collator = nameCollator(locale);
  return [...items].sort((a, b) => collator.compare(a.name, b.name));
};

/** Counts real beds only: empty layout cells never count (FIX of DEF-DATA-01). */
export const countRoomBeds = (
  items: BedLayoutItem[],
): Pick<Room, 'totalBeds' | 'availableBeds' | 'occupiedBeds'> => {
  const beds = items.filter((item) => item.bedId !== null);
  const availableBeds = beds.filter(
    (item) => item.status === 'AVAILABLE',
  ).length;
  return {
    totalBeds: beds.length,
    availableBeds,
    occupiedBeds: beds.length - availableBeds,
  };
};

/** Groups layout items by room name; rooms are sorted by name (FR-DATA-005). */
export const groupBedsIntoRooms = (
  items: BedLayoutItem[],
  locale?: string,
): Room[] => {
  const byRoom = new Map<string, BedLayoutItem[]>();
  items.forEach((item) => {
    byRoom.set(item.roomName, [...(byRoom.get(item.roomName) ?? []), item]);
  });
  const rooms = [...byRoom].map(([name, beds]) => ({
    name,
    ...countRoomBeds(beds),
    beds,
  }));
  return sortByName(rooms, locale);
};

/** Groups the layout of a ward into rooms; the ward totals stay those of the detail response (FR-DATA-002). */
export const buildAdmissionLocationDetail = (
  layout: AdmissionLocationLayout,
  locale?: string,
): AdmissionLocationDetail => ({
  uuid: layout.uuid,
  name: layout.name,
  totalBeds: layout.totalBeds,
  occupiedBeds: layout.occupiedBeds,
  rooms: groupBedsIntoRooms(layout.bedLayouts, locale),
});
