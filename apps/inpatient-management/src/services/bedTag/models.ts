export interface BedTag {
  id: number;
  uuid: string;
  name: string;
}

export interface BedTagMap {
  uuid: string;
  bedTag: BedTag;
}

/** Raw `POST bedTagMap/` response: only the uuid is usable (LIVE: the tag name is null, the tag uuid is random). */
export interface RawBedTagMapCreated {
  uuid: string;
}
