export interface BedTagResponse {
  id: number;
  uuid: string;
  name: string;
}

export interface BedTagMapResponse {
  uuid: string;
  bedTag: BedTagResponse;
}

/** Body of `POST bedTagMap/`. */
export interface AssignBedTagRequest {
  bedId: number;
  bedTagId: number;
}

/** Response of `POST bedTagMap/`: only the uuid is usable (LIVE: the tag name is null, the tag uuid is random). */
export interface BedTagMapCreatedResponse {
  uuid: string;
}
