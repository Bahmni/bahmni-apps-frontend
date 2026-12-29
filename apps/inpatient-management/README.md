# @bahmni/inpatient-management-app

Inpatient Management application for Bahmni (React 19): the shell of the Bed Management / ADT patient-assignment UI.
It is served by the distro at `/bahmni-v2/inpatient-management`.

## Routes (router paths, relative to `/inpatient-management`)

| Path | Behaviour |
|---|---|
| `/` | redirect (replace) to `/ward-management/queues`, query kept |
| `/ward-management` | redirect (replace) to `/ward-management/queues`, query kept |
| `/ward-management/queues` | Patient Queues |
| `/ward-management/beds` | Bed Management |
| `/ward-management/beds/bed/:bedId` | Bed Management, bed in context |
| `/ward-management/beds/patient/:patientUuid` | Bed Management, patient in context |
| `*` | redirect (replace) to `/`, query kept |

Ward and room selection live in the search params `ward` and `room`.

## Configuration

Reads `/bahmni_config/openmrs/apps/ipd/app.json` (format unchanged from the legacy bedmanagement app), validates it with `src/providers/inpatientConfig/schema.json` and applies the legacy defaults.

## Running unit tests

Run `yarn nx test @bahmni/inpatient-management-app` to execute the unit tests via [Jest](https://jestjs.io/).
