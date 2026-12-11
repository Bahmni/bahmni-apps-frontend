# ADR: Patient Queues in bahmni-apps-frontend

<!-- prettier-ignore -->
|  |  |
|---|---|
| **Status** | Implemented in BAH-5069 |
| **Jira** | BAH-5258 (parent BAH-5068; informs BAH-5069 and BAH-5256) |
| **Scope** | Clinical app first; the widgets and services are reusable by other apps |
| **Implementation** | bahmni-apps-frontend [#800](https://github.com/Bahmni/bahmni-apps-frontend/pull/800), standard-config [#224](https://github.com/Bahmni/standard-config/pull/224), clinic-config [#342](https://github.com/Bahmni/clinic-config/pull/342) |

## Context

The legacy Angular "Patient Queue" page is one shared module (`common/patient-search`) used by six apps: clinical, adt, ipd, ot, document-upload and orders. Each tab is an `org.bahmni.patient.search` entry in the app's `extension.json`; shared settings sit in `app.json`. Opening a tab runs `GET /openmrs/ws/rest/v1/bahmnicore/sql?q=<query>&location_uuid=..&provider_uuid=..`; clicking a patient opens `forwardUrl`.

The clinical React app already has the tab framework: a list page that reads `extensions[]` from `clinical/v2/app.json`, `searchView` (one tab per extension), a widget registry with `defaultSearch` and `commonSearch`, `DataTable`, and `getConfig` for validated config. What was missing was a widget for the list tabs that call an API, and the tabs config in `clinical/v2/app.json`, which had no `extensions` (the clinical list page showed "No extensions configured"). BAH-5069 adds both.

In React the queue is the whole page; each tab is a widget. The tab widgets are `apiList` (new, a list from a GET API), `defaultSearch` (name or ID search) and `commonSearch` (criteria search). They differ too much in shape to share one widget, so each tab has its own config file. `apiList` is written in the style of `commonSearch` (`url`, `resultFields`, `actions`), so the two configs read alike.

**Goal:** a v2 config that supports **everything the legacy config supported**, with the same key names wherever possible, so a legacy tab moves over with few edits. Sections 2 to 4 describe what is built; "Not built yet" lists the legacy behaviour that is still open. Parity is measured against what the legacy code reads (15 `extensionParams` keys, 6 `app.json` keys, plus built-in behaviour), not only against the shipped samples, because implementers' own configs may use any of them.

## Decisions

1. **One `apiList` widget** in `@bahmni/widgets`, registered in the existing registry next to `defaultSearch` and `commonSearch`, and exported from the package so a bundler keeps the registration. It lists rows from a configured GET API: the SQL queue first, FHIR lists too. A search bar filters the loaded rows by name or ID. Clinical goes first.
2. **One config file per widget:** `activePatientsConfig.json` (and one per distinct list tab), `commonSearchConfig.json`, `defaultSearchConfig.json`. There is no shared file and no tab lookup: each extension names its own file in `configUrl`.
3. **Each widget loads its own config** from `extensionParams.configUrl` with `getConfig` and its own schema, as `defaultSearch` and `commonSearch` already do. There is no inline `config`, no config handoff from `searchView`, and no registration schema change.
4. **`searchHandler` is always a widget key** (`apiList`, `defaultSearch`, `commonSearch`). The SQL query name moves into `params.q`. A misspelled widget shows "widget not registered", not a failing SQL call.
5. **`apiList` config follows `commonSearch`:** `url`, `resultFields` (JSONata `expression`) and `actions` (`navigate` with `navigationURL`), with the same keys and the same action shape; `pageSize` is optional. Legacy `forwardUrl` becomes an action. The table is the `commonSearch` `ResultsTable`.
6. **GET only, driven by config.** `url` and `params`; no `method`, `body` or `headers`. Every shipped queue tab is a GET, and the widget sends the request again on refresh, so only a read is safe. `{name}` placeholders come from a fixed, case-sensitive list: `locationUuid`, `providerUuid`, `patientUuid`, `today`. An unknown name is a config error.
7. **`view` accepts `table` only.** The schema rejects other values. Tile (needs the BAH-5256 design) and custom views are added when they are built, as new `view` values, without changing existing configs.
8. **Sort, search and paging run in the browser** with `DataTable`, because the SQL endpoint has no sort, search or paging. Every column is sortable unless it sets `enableSort: false`; the search bar matches `searchColumns` (default `identifier` and `name`, as in legacy); `pageSize` is optional, and without it the whole response is shown.
9. **No backend change.** The queue calls the same `bahmnicore/sql` endpoint as the Angular page, and FHIR lists use the existing FHIR endpoints. The frontend never builds or edits SQL; it sends only the query name.
10. **Navigation follows the convention of each mechanism.** Table links (`apiList`, `commonSearch`) are plain links with a complete path from the server root, as the legacy `forwardUrl` and the dashboard `navigationURL` are: `/bahmni-v2/clinical/{uuid}` for the new app, `/bahmni/clinical/index.html#/...` for the legacy one. `defaultSearch` navigates through the router, which adds the base name, so its `patientDetailUrl` has none: `/clinical/{{patientUuid}}`.
11. **Deferred:** print (`showPrint`, `printHtmlLocation`), the `patientSearch.*` fetch settings, refactoring `defaultSearch` to the `commonSearch` style, and the items under "Not built yet". Each can be added later without changing existing configs.

## 1. Config mapping (legacy to v2)

Where we looked: the legacy code, `standard-config` and `clinic-config` (40 queue entries across 6 apps), the standard Bahmni environment, a local Bahmni, and the Bahmni wiki (the Configure Patient Lists / Queues, `extension.json`, Bahmni App Configuration and Data Quality Dashboard pages). One row per legacy key. **Same** means the same name and meaning.

<!-- prettier-ignore -->
| Legacy key | v2 | Status | Notes |
|---|---|---|---|
| `id` | `id` | Same | Unique per tab |
| `extensionPointId` | `org.bahmni.<app>.v2.search` | Changed | Clinical's is `org.bahmni.clinical.v2.search` |
| `type` | - | Not carried | Only `config` entries are used as tabs; the extension point decides the kind of UI |
| `label`, `display` | `translationKey` | Moved | Legacy fallback text goes to the locale file |
| `translationKey` (in `extensionParams`) | `translationKey` (tab level) | Moved | |
| `order` | `order` (tab level) | Same | Read by the page, not by the widget |
| `requiredPrivilege`, `requiredPrivileges` | `requiredPrivileges` (array) | Changed | The user needs at least one; legacy read only the singular key |
| `searchHandler` | `params.q` in the `apiList` config | Renamed | The SQL query name. `extensionParams.searchHandler` now holds the widget key; a legacy tab without a query becomes a `defaultSearch` tab |
| `view` | `view` | Partly | Only `table` is accepted; legacy default was `tile` |
| `templateUrl` | - | Deferred | Needs the custom view; no React view is registered yet |
| `forwardUrl` | `actions[].navigationURL` | Moved | Attached to a column with `action`; a complete path such as `/bahmni-v2/clinical/{uuid}`. `{{patientUuid}}` becomes `{uuid}`, `{{visitUuid}}` becomes `{activeVisitUuid}`; any SQL column works |
| `links`, `linkColumn` | An `action` on that result field | Changed | Any field can reference an action; the map of URL by cell value has no shipped use and is not carried |
| `targetedTab` | - | Deferred | Links open in the same tab; `newTab` and `targetedTab` are not built, and Ctrl or Cmd click opens a new tab |
| `searchColumns` | `searchColumns` | Same | The row fields the search bar matches, by field name (a dotted path for nested rows). Legacy matched `identifier` and `name` when it was not set, and so does v2 |
| `refreshTime` | `refreshTime` | Same | Seconds; 0 or absent means no refresh |
| `additionalParams` | `params.additionalParams` | Moved | A string value; an object value is not converted to JSON yet (see "Not built yet") |
| `showPrint`, `printHtmlLocation` | - | Deferred | No shipped use, and no list template exists (decision 10); a legacy tab that sets them loses the Print button until print is added |
| `extension-<name>.json` | - | Deferred | Tab sets such as Programs and the wiki's Data Quality Dashboard (`extension-dataintegrity.json`); there is no `configName` yet, and the list page route is open |
| `forwardButtonTitle`, `tabularViewHeadingOrder`, `searchParams` | - | Not carried | Never read, or mapped and never used |
| `ignoredTabularViewHeadings` (app.json) | - | Not needed | Columns are declared in `resultFields`, so nothing needs hiding |
| `identifierHeadings` (app.json) | `action` on a result field | Changed | A field with an `action` renders as a link |
| `iconAttribute` (app.json) | - | Deferred | Not used in `standard-config` or `clinic-config` |
| `preferExtraIdInSearchResults` (app.json) | - | Phase 2 | Belongs to the tile view; shipped as `true` in `clinic-config` |
| `patientSearch.*` (app.json) | - | Deferred | `debounceSearch` and `serializeSearch` are shipped as `false`, `fetchDelay` is the 2000 ms default; nothing in React reads them (decision 10) |
| `filterOutAttributeForAllSearch` (app.json) | `defaultSearch` config | Later | A default search feature; see C7 |

## 2. Config contract

### 2.1 Tabs in app.json

Tabs go in `clinical/v2/app.json` under `extensions`. The page reads everything outside `extensionParams` (label, privilege, `order`) and sorts the tabs by `order`; a tab without `order` comes last. `extensionParams` holds `searchHandler` (the widget key) and `configUrl` (the widget's config file). The tab `id` only has to be unique.

`clinic-config` ships these five tabs: Active, Active - Legacy and My Patients (`apiList`), All (`defaultSearch`) and Advanced Search (`commonSearch`). `standard-config` adds Programs, OPD-1 and PatientsByLocation:

```json
[
  {
    "id": "bahmni.clinical.v2.search.activePatients",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "MODULE_LABEL_ACTIVE_KEY",
    "requiredPrivileges": ["app:clinical"],
    "order": 1,
    "extensionParams": {
      "searchHandler": "apiList",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/activePatientsConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.activePatientsLegacy",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "MODULE_LABEL_ACTIVE_LEGACY_KEY",
    "requiredPrivileges": ["app:clinical:legacyPatientTabs"],
    "order": 2,
    "extensionParams": {
      "searchHandler": "apiList",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/activePatientsLegacyConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.myPatients",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "MODULE_LABEL_MY_PATIENTS_KEY",
    "requiredPrivileges": ["app:clinical"],
    "order": 3,
    "extensionParams": {
      "searchHandler": "apiList",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/myPatientsConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.all",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "MODULE_LABEL_ALL_KEY",
    "requiredPrivileges": ["app:clinical"],
    "order": 8,
    "extensionParams": {
      "searchHandler": "defaultSearch",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/defaultSearchConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.commonSearch",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "ADVANCED_SEARCH_LABEL",
    "requiredPrivileges": ["app:clinical"],
    "order": 10,
    "extensionParams": {
      "searchHandler": "commonSearch",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/commonSearchConfig.json"
    }
  }
]
```

- **Labels.** `translationKey` reuses the legacy keys (`MODULE_LABEL_ACTIVE_KEY`, `MODULE_LABEL_MY_PATIENTS_KEY`, `MODULE_LABEL_ALL_KEY` and the others) in the config repo's `i18n/clinical` files, which the legacy app reads too. The new keys (`PATIENT_QUEUE_COLUMN_*` and the Advanced Search labels) go in the same files, in English and Spanish.
- **One file per distinct list.** Tabs that run the same list point at the same file. In `standard-config`, Programs reuses `activePatientsConfig.json` and OPD-1 reuses `myPatientsConfig.json`, as the legacy tabs ran the same queries.
- **Legacy twins.** _Active - Legacy_ has its own file whose `navigationURL` is the legacy dashboard URL, and its extension requires `app:clinical:legacyPatientTabs`.
- **Schemas.** Clinical's `extensionParams` allows extra keys, so the entries pass; only `order` is typed (2.7). Registration needs no change, because `extensionParams` stays `searchHandler` and `configUrl`.

### 2.2 apiList config (list tabs)

`clinical/v2/extensions/myPatientsConfig.json` in `standard-config`. The same call the Angular page makes, with `commonSearch`-style `resultFields` and `actions`:

```json
{
  "view": "table",
  "url": "/openmrs/ws/rest/v1/bahmnicore/sql",
  "params": {
    "q": "emrapi.sqlSearch.activePatientsByProvider",
    "v": "full",
    "location_uuid": "{locationUuid}",
    "provider_uuid": "{providerUuid}"
  },
  "requires": ["locationUuid", "providerUuid"],
  "refreshTime": 30,
  "resultFields": [
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_IMAGE",
      "type": "image",
      "expression": "\"/openmrs/ws/rest/v1/patientImage?patientUuid=\" & uuid"
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_NAME",
      "expression": "name",
      "action": "openPatient"
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_IDENTIFIER",
      "expression": "identifier",
      "action": "openPatient"
    }
  ],
  "actions": [
    {
      "key": "openPatient",
      "type": "navigate",
      "requiredPrivileges": ["app:clinical"],
      "navigationURL": "/bahmni-v2/clinical/{uuid}"
    }
  ]
}
```

_Active_ uses the same shape with `params.q` set to `emrapi.sqlSearch.activePatients` and no `provider_uuid`; _PatientsByLocation_ uses `emrapi.sqlSearch.activePatientsByLocation`. The example has no `pageSize`, so the whole list is shown; adding `"pageSize": 10` pages it in the browser.

<!-- prettier-ignore -->
| Key | Meaning |
|---|---|
| `view` | Optional. Only `table` is accepted |
| `url` | Required. A path starting with `/`, no host; may hold `{name}` placeholders |
| `params` | Query parameters added to the URL. Values are text (a number or boolean is converted); a value with a `{name}` placeholder that has no value drops the parameter |
| `requires` | Names from 2.3 that must have a value, otherwise the request is not sent |
| `response.rows` | JSONata path to the rows. Not needed for SQL, which returns a bare array; `entry.resource` for a FHIR Bundle |
| `pageSize` | Optional. Rows per page, in the browser. Without it there is no pagination and the whole response is shown |
| `refreshTime` | Seconds between refreshes; 0 or absent means none. The refresh is paused while a search term is typed, as in legacy |
| `resultFields` | Required. The columns, with the keys `commonSearch` uses (`translationKey`, `expression`, `enableSort`, `sortOrder`, `filterType`, `action`, `transform`), plus `type`: `image` shows the value as a photo (below); `name` is accepted and reserved for a clickable name cell with a bed icon, which is not built |
| `actions` | `navigate` actions: `key`, `type`, `navigationURL`, optional `requiredPrivileges`. A result field names one with `action` |
| `searchColumns` | The row fields the search bar matches: a field name or a dotted path such as `subject.display`. Default `identifier` and `name` |
| `searchPlaceholder` | Translation key for the search bar placeholder. Default `REGISTRATION_PATIENT_SEARCH_INPUT_PLACEHOLDER` |

- **Schema.** `apiList` has its own `schema.json`. It declares the 2019-09 draft, because `getConfig` compiles every widget schema with Ajv 2019 and cannot resolve the draft-07 meta-schema. It rejects unknown keys, so `method`, `body`, `headers`, `newTab` and `view: "tile"` are config errors. `url` and `resultFields` are required. `url` must start with `/` but not `//`. `requires` takes only the names in 2.3.
- **Action check.** JSON Schema cannot express that action keys are unique and that every `action` on a field names an existing action. The widget runs the same check `commonSearch` runs (`validateConfigForActions`); a failure is a config error in that tab.
- **One action, many fields.** An action is defined once in `actions` and referenced by its `key` from any number of fields: in the example, identifier and name both use `openPatient`. Keys are unique so a reference is never ambiguous.
- **Click target.** `navigationURL` placeholders are JSONata over the row, in single braces: `{uuid}`, `{activeVisitUuid}`, any column the query returns. The URL is used as written, a complete path from the server root (section 4, Links). `defaultSearch` keeps its own `{{patientUuid}}` syntax in `patientDetailUrl`.
- **Photo.** A field with `type: "image"` shows the value of its `expression` as an image. The shipped configs build the URL from the row's `uuid`, the URL legacy used: `"/openmrs/ws/rest/v1/patientImage?patientUuid=" & uuid`. The browser requests each image itself, lazily, with the session cookie, so the URL must be on the app's own server (an `<img>` cannot send a bearer token). An empty value or a failed load shows a grey box. A photo column is not sortable unless it sets `enableSort`, and it takes only the width it needs.
- **Search bar.** It sits above the table in the same card as the All tab's search box. It filters the loaded rows as you type (case-insensitive, any `searchColumns` field) and does not call the API. Enter, or the Search button, opens the patient when exactly one row matches and the user has the action's privilege.
- **Count.** The widget reports its row count (the filtered count while a term is typed, unknown while loading or after an error) through `onCountChange`, and the tab shows it as `Active (20)`, as legacy did for tabs with a SQL handler. Every list tab loads at page start, so the counts appear together. Tabs that report no count, such as All, show none.

### 2.3 Request rules: where values go, and which names exist

`url` and `params` may hold `{name}` placeholders. The names are a fixed list, case-sensitive:

<!-- prettier-ignore -->
| Name | Comes from | Note |
|---|---|---|
| `locationUuid` | `getUserLoginLocation()` (the login location cookie) | exists today |
| `providerUuid` | `useActivePractitioner()` | exists today |
| `patientUuid` | `usePatientUUID()` (route `/:patientUuid`) | exists today; patient screens only |
| `today` | the local date, `yyyy-MM-dd` (for example FHIR `date=ge{today}`) | new; local time, not UTC |

- **Names are exact.** `{locationUuid}` works; `{locationuuid}`, `{session.locationUuid}` and `{cookies.x}` do not. The widget checks every `{name}` when the config loads and shows a config error for an unknown one. Without the check, a typo such as `{locationuuid}` is dropped silently and the SQL endpoint answers HTTP 500. Braces that hold anything but a plain name, such as a JSON string in `additionalParams`, are left alone.
- **Never exposed:** cookies, `localStorage` and the page object. The login cookie (`JSESSIONID`) is HttpOnly and the browser sends it by itself. Of the cookies the app reads (`bahmni.user` and `bahmni.user.location`), only the login location is offered, as `locationUuid`.
- **Where a value goes.** In the `url` path or query (`/Patient/{patientUuid}`, `/Encounter?patient={patientUuid}`) a missing value stops the request. In `params` a missing value drops the parameter, so add `requires` to stop the request instead: without it, a missing `patientUuid` sends `/Encounter` with no patient filter and returns every encounter. While the active practitioner is still loading, a list that uses `providerUuid` waits instead of failing.
- **Values are URL-encoded.** The widget encodes a value placed in the `url` path, and the HTTP client encodes `params`, so a value such as `x&location=ALL` stays one value.
- **No headers.** Login is the browser cookie, and the endpoints used return the same rows with or without `Accept` headers.
- **Scope.** The queue page has no patient in its route, so `patientUuid` applies to patient screens. Another name is added only when a real need appears.

### 2.4 FHIR example configs

Both ran against `ws/fhir2/R4` on the standard environment. Encounters today at the login location:

```json
{
  "view": "table",
  "url": "/openmrs/ws/fhir2/R4/Encounter",
  "params": {
    "location": "{locationUuid}",
    "date": "ge{today}",
    "_sort": "-date",
    "_count": 50
  },
  "response": { "rows": "entry.resource" },
  "pageSize": 10,
  "refreshTime": 60,
  "searchColumns": ["subject.display"],
  "resultFields": [
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_NAME",
      "expression": "subject.display",
      "enableSort": true,
      "action": "openPatient"
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_VISIT_TYPE",
      "expression": "type[0].coding[0].display",
      "enableSort": true
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_STARTED",
      "expression": "period.start",
      "transform": "formatDateTime",
      "enableSort": true,
      "sortOrder": "desc"
    }
  ],
  "actions": [
    {
      "key": "openPatient",
      "type": "navigate",
      "requiredPrivileges": ["app:clinical"],
      "navigationURL": "/bahmni-v2/clinical/{$substringAfter(subject.reference, \"/\")}"
    }
  ]
}
```

Encounters of the patient on screen:

```json
{
  "view": "table",
  "url": "/openmrs/ws/fhir2/R4/Encounter",
  "requires": ["patientUuid"],
  "params": {
    "patient": "{patientUuid}",
    "location": "{locationUuid}",
    "_sort": "-date",
    "_count": 20
  },
  "response": { "rows": "entry.resource" },
  "pageSize": 10,
  "resultFields": [
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_STARTED",
      "expression": "period.start",
      "transform": "formatDateTime",
      "enableSort": true
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_VISIT_TYPE",
      "expression": "type[0].coding[0].display"
    }
  ]
}
```

- **`response.rows`:** `entry.resource` unwraps the FHIR Bundle; a single resource uses `$`.
- **`ge{today}`:** today's local date with the FHIR `ge` prefix.
- **`searchColumns`:** the rows are FHIR resources, so a nested field is a dotted path (`subject.display`).
- **`navigationURL`:** a FHIR encounter has no patient uuid of its own; it is in `subject.reference` (`Patient/<uuid>`), so `$substringAfter` takes the part after the slash.
- **Gender:** `formatGender` looks up `GENDER_<VALUE>` and FHIR sends `male`, so the expression maps it to M or F. The locale has only those two keys, so other and unknown show as O and U.
- **Dates:** `formatDate` turns a partial date such as `1986` into `01/01/1986`, so a FHIR `birthDate` is shown as text.
- **Paging** stays in the browser; no server paging is used.

### 2.5 commonSearch config (Advanced Search tab)

`clinical/v2/extensions/commonSearchConfig.json`. The array of contexts is the existing `commonSearch` config; its schema does not change:

```json
[
  {
    "context": "patient",
    "translationKey": "ADVANCED_SEARCH_LABEL",
    "requiredPrivileges": ["app:clinical"],
    "url": "/openmrs/ws/rest/v1/patient/search",
    "pageSize": 10,
    "batchSize": 50,
    "criteria": [
      {
        "id": "given-name",
        "field": { "key": "names.givenName" },
        "translationKey": "PATIENT_QUEUE_CRITERION_GIVEN_NAME",
        "default": true,
        "input": {
          "kind": "text",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_GIVEN_NAME_PLACEHOLDER"
        }
      },
      {
        "id": "family-name",
        "field": { "key": "names.familyName" },
        "translationKey": "PATIENT_QUEUE_CRITERION_FAMILY_NAME",
        "input": {
          "kind": "text",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_FAMILY_NAME_PLACEHOLDER"
        }
      },
      {
        "id": "gender",
        "field": { "key": "gender" },
        "translationKey": "PATIENT_QUEUE_CRITERION_GENDER",
        "input": {
          "kind": "options",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_GENDER_PLACEHOLDER",
          "options": [
            { "translationKey": "GENDER_F", "value": "F" },
            { "translationKey": "GENDER_M", "value": "M" }
          ]
        }
      },
      {
        "id": "birthdate",
        "field": { "key": "birthdate" },
        "translationKey": "PATIENT_QUEUE_CRITERION_BIRTHDATE",
        "input": {
          "kind": "date",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_BIRTHDATE_PLACEHOLDER",
          "rangeAllowed": true
        }
      }
    ],
    "resultFields": [
      {
        "translationKey": "PATIENT_QUEUE_COLUMN_IDENTIFIER",
        "expression": "identifiers[preferred = true][0].identifier",
        "enableSort": true,
        "action": "openPatient"
      },
      {
        "translationKey": "PATIENT_QUEUE_COLUMN_NAME",
        "expression": "name.givenName & \" \" & name.familyName",
        "enableSort": true
      },
      {
        "translationKey": "PATIENT_QUEUE_COLUMN_GENDER",
        "expression": "gender",
        "transform": "formatGender"
      },
      {
        "translationKey": "PATIENT_QUEUE_COLUMN_BIRTH_DATE",
        "expression": "birthdate",
        "transform": "formatDate",
        "enableSort": true
      }
    ],
    "actions": [
      {
        "key": "openPatient",
        "type": "navigate",
        "requiredPrivileges": ["app:clinical"],
        "navigationURL": "/bahmni-v2/clinical/{uuid}"
      }
    ]
  }
]
```

The shipped config searches by given name, family name, gender and date of birth, so it holds no installation-specific ids. A criterion on `identifiers` or `attributes` needs a `keyType`, the identifier type or person attribute type uuid, which differs per installation (section 7). `navigationURL` is a complete path, as in `apiList`.

### 2.6 defaultSearch config (All tab)

`clinical/v2/extensions/defaultSearchConfig.json`. The existing `defaultSearch` config; its schema does not change:

```json
{
  "patientDetailUrl": "/clinical/{{patientUuid}}",
  "customAttributes": [
    {
      "translationKey": "REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER",
      "type": "person",
      "fields": ["phoneNumber", "alternatePhoneNumber"],
      "expectedFields": [
        {
          "field": "phoneNumber",
          "translationKey": "REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER"
        },
        {
          "field": "alternatePhoneNumber",
          "translationKey": "REGISTRATION_PATIENT_SEARCH_HEADER_ALTERNATE_PHONE_NUMBER"
        }
      ]
    },
    {
      "translationKey": "REGISTRATION_PATIENT_SEARCH_DROPDOWN_EMAIL",
      "type": "person",
      "fields": ["email"],
      "expectedFields": [
        {
          "field": "email",
          "translationKey": "REGISTRATION_PATIENT_SEARCH_HEADER_EMAIL"
        }
      ]
    },
    {
      "translationKey": "REGISTRATION_PATIENT_SEARCH_DROPDOWN_VILLAGE",
      "type": "address",
      "fields": ["city_village"],
      "expectedFields": [
        {
          "field": "city_village",
          "translationKey": "REGISTRATION_PATIENT_SEARCH_HEADER_VILLAGE"
        }
      ]
    },
    {
      "translationKey": "REGISTRATION_PATIENT_SEARCH_DROPDOWN_LOCALITY",
      "type": "address",
      "fields": ["address2"],
      "expectedFields": [
        {
          "field": "address2",
          "translationKey": "REGISTRATION_PATIENT_SEARCH_HEADER_LOCALITY"
        }
      ]
    }
  ]
}
```

<!-- prettier-ignore -->
| Key | Meaning |
|---|---|
| `patientDetailUrl` | Where a result opens. Default `/registration/patient/{{patientUuid}}`; clinical sets `/clinical/{{patientUuid}}` (BAH-5069 requires the queue to open the consultation). The widget opens it through the router, which adds the `/bahmni-v2` base, so the value has no base name; a value with one opens `/bahmni-v2/bahmni-v2/...` |
| `customAttributes[]` | One entry per option in the attribute dropdown |
| `type` | `person` (person attribute) or `address` (address field); the schema also allows `program` and `appointment` |
| `fields` | Attribute or address field names that are searched |
| `expectedFields[]` | Result columns (`field`, `translationKey`); a value shows only if its `field` is also in `fields` |
| `appointment[]` | Same entry shape, for appointment search |

The name and ID box is always present. The widget's own labels (`REGISTRATION_PATIENT_SEARCH_*`) are in the clinical app locale; the attribute dropdown and extra column labels of the shipped config are in the config repo's `i18n/clinical` files. A link to a legacy Angular page cannot be configured here, because the router would add the base name to it, so the legacy All tab is not shipped (see "Not built yet").

### 2.7 Schema changes

Clinical: type `order` on the extension (clinical already accepts the entries; this makes the key explicit):

```diff
--- a/apps/clinical/src/providers/clinicalConfig/schema.json
+++ b/apps/clinical/src/providers/clinicalConfig/schema.json
@@ -300,6 +300,7 @@
           "extensionPointId": { "type": "string" },
           "translationKey": { "type": "string" },
           "icon": { "type": "string" },
+          "order": { "type": "number" },
           "requiredPrivileges": {
             "type": "array",
             "items": { "type": "string" }
```

Nothing changes in registration's schema. Every config in this ADR is a file named by `configUrl`, which its `extensionParams` already allows.

**Why the app schema stays loose:** a validation failure there breaks the whole app. Each widget validates its own config with its own schema (Ajv 2019, as `getConfig` does), so one bad tab shows an error in that tab only.

## 3. Widget contract

`SearchWidgetProps` holds `extensionParams` (`searchHandler`, `configUrl`) and an optional `onCountChange(count: number | null)`. A widget calls it to report how many rows it shows, and `searchView` shows the number in the tab label. A widget that never calls it shows no count.

- Each widget loads its own config with `getConfig(configUrl, schema)` through React Query, which caches per URL, and validates it with its own schema. A bad config shows an error in that tab only.
- `defaultSearch` and `commonSearch` work the same way, so registration's search pages are unchanged.

To add a widget:

1. Create the component in `packages/bahmni-widgets/src/search/<name>/` with its own `schema.json`, which declares the 2019-09 draft.
2. Load the config with `getConfig(configUrl, schema)`, and run any check the schema cannot express.
3. Register it in `<name>/index.ts`: `registerSearchWidget({ key: '<name>', component: Widget })`. Import that folder from `search/index.ts` so it loads, and export the component from there and from the package index, so a bundler keeps the registration.
4. Add an extension to the app's `v2/app.json` with `extensionParams: { searchHandler: '<name>', configUrl }`.
5. Add the widget's text keys to `apps/<app>/public/locales/locale_en.json` and `locale_es.json`, and the labels the config defines to the config repo's `i18n/<app>` files.
6. Set `requiredPrivileges` on the extension. Tabs the user cannot access are hidden.
7. Test it by registering it in a test, as `apps/clinical/src/pages/list/extensions/searchView/__tests__/index.test.tsx` does, and call `clearSearchWidgetRegistry()` afterwards. Compile the schema in a test with `new Ajv2019()`, the way `getConfig` does.

The `apiList` widget lives in `packages/bahmni-widgets/src/search/apiList/`: the component, `schema.json`, `models.ts`, `utils.ts` (placeholder resolver, row extraction, search filter) and its styles. It renders the `commonSearch` `ResultsTable`, resolves links with `resolveNavigationURL`, and makes the GET with `get` from `@bahmni/services`, so there is no separate service. `ResultsTable` gained optional `id`, `title`, `emptyStateMessage` and `defaultPageSize` props, optional `pageSize` and `batchSize` in its config type, and the image cell. Without a cursor, `ResultsTable` shows no pagination unless `defaultPageSize` is set, so `commonSearch` behaves as before.

## 4. Table, columns, sorting, pagination, links

- **Table first.** `view` is `table`; `tile` (avatar, bed icon, icons, infinite scroll) and `custom` (for example Notifications, a micro-frontend today) follow without changing existing configs.
- **Columns** are declared in `resultFields`, in order, with translated headers. The table sizes them to their content and wraps a long value inside its own cell, using the `apiList` stylesheet only, so the shared `DataTable` layout is unchanged.
- **Sorting:** every column is sortable unless it sets `enableSort: false` (a photo column is not); `sortOrder` sets the starting direction. Rows keep server order until a header is clicked. Legacy sorted empty values last; the current `DataTable` puts them first when ascending, and BAH-5069 asks for the legacy order (see "Not built yet").
- **Search:** the search bar matches `searchColumns`, or `identifier` and `name` when it is not set. `filterType` on a field adds the per-column filter of `DataTable`.
- **Pagination:** optional. With `pageSize` the rows are paged in the browser; without it the whole response is shown, as legacy did. The footer spans the full width of the table.
- **Behaviour kept from legacy:** the tab count `(n)`, with the filtered count while typing; Enter with one match opens the patient; the refresh pauses while a term is typed.
- **Not kept yet:** restoring the last selected tab and the name cell with its bed icon (`type: "name"`).
- **Print is deferred.** Legacy `showPrint` shows a Print button that renders an Angular HTML file (`printHtmlLocation`) from the rows on screen. Neither key is used in `standard-config` or `clinic-config`; the only known use is the wiki's Data Quality Dashboard. The template service and `DocumentPrintButton` already exist, but no list template does and no search widget passes rows to the button. If needed later, a `printOptions` key can be added to `apiList` without changing existing configs: it would reuse `DocumentPrintButton`, send the filtered and sorted rows as `data` through `getRenderData`, and render a new list template registered in `templates.json`. Until then the browser's print covers the rare case.
- **One row per patient** is the query's job. The widget does not de-duplicate.
- **Links.** `navigationURL` is filled from the row with `resolveNavigationURL`, and every value is URL-encoded. If a value is missing, the cell is plain text, never a broken URL (the legacy `formatUrl` returns `.../undefined`). The table renders a plain link, so a click is a full page load, and the URL is a complete path from the server root:
  - `/bahmni-v2/clinical/{uuid}` opens the new consultation;
  - `/bahmni/clinical/index.html#/default/patient/{uuid}/dashboard` opens the legacy dashboard.

  This is how legacy opened a patient (`$window.open(forwardUrl, '_self')` with `/bahmni-v2/clinical/{{patientUuid}}` in the config) and how `commonSearch`, `VisitsTable` and the dashboard `navigationURL` work today. `defaultSearch` is the exception: it navigates through the router, so its `patientDetailUrl` is a router path with no base name. Registration follows the same split, with `/registration/patient/<uuid>` in the router and `/bahmni-v2` added only where a plain link needs it.

- **A new tab is not supported.** The widget has no `newTab` or `targetedTab`; users can Ctrl or Cmd click a link.

## 5. Extension points

Legacy code reads 18 named extension points, plus ones named at runtime (the home and admin dashboards, registration's `nextStepConfigId`, and the `extnPointId` directive attribute). This card uses one, `org.bahmni.patient.search`, shared by all six apps and documented on the wiki. Every other point is a separate feature.

<!-- prettier-ignore -->
| Extension point | Used for | Type | Entries (standard + clinic / env) | Wiki |
|---|---|---|---|---|
| `org.bahmni.patient.search` | Patient queue (this card), 6 apps | config | 40 / 32 | yes |
| `org.bahmni.home.dashboard` | Home tiles | link | 27 / 16 | yes |
| `org.bahmni.admin.dashboard` | Admin tiles | link | 8 / 5 | yes |
| `org.bahmni.clinical.consultation.board` | Consultation tabs | link | 18 / 13 | yes |
| `org.bahmni.clinical.conceptSetGroup.<name>` | Observation templates (dynamic name) | config | 13 / 10 | yes |
| `org.bahmni.adt.*.action` (4 points) | Admit, transfer, discharge, undo buttons; the ipd twins are read by code but not configured | config | 8 / 8 | no |
| `org.bahmni.appointments` | Appointments app (separate repo) | link | 2 / 1 | no |
| Registration points (5 read by code) | Next steps, forms, result actions, identifier lookup | link, config, forms | 8 / 4 | partly |
| `clinical.treatment.links`, `bahmni.admin.csvExport`, `bahmni.admin.orderSet` | Read by code; no entries on these points | link | 0 / 0 | no |
| `orders.search`, `clinical.orders`, `admin.v2.dashboard` | Declared or configured, nothing reads them | - | 2 / 1 | no |

The environment serves `standard-config`; `clinic-config` is not deployed there. Counts are legacy `extension*.json` files. The wiki pages date from 2017 and 2022, so the code is the source of truth.

- **Legacy never validated extension points.** The framework builds its list from the entries themselves, so any string worked. The wiki says the id must match one declared in `app.json`, but the code does not enforce it.
- **The page already ignores points it has no handler for.** A misspelled `org.bahmni.clinical.v2.serch` silently shows no tabs.
- **Proposal:** the supported points are fixed by code. Warn on unknown points, and list the supported ones. No schema enum, so a bad value cannot break the whole app.
- The wiki confirms the rules used here: no `searchHandler` means the default search, and `additionalParams` is documented as an object.

## 6. Reusability

- **Where:** the widgets in `@bahmni/widgets`, the service in `@bahmni/services`, both reusable. Each app keeps its own list page and tabs component, as today; the clinical copy is the one changed here.
- **To use the queue in another app:**
  1. Add the extension point `org.bahmni.<app>.v2.search` and a handler for it in that app's list page.
  2. Add the tab extensions to the app's `v2/app.json`, each with a config file.
  3. Check that app's config schema accepts `searchHandler` and `configUrl` in `extensionParams` (clinical and registration do).
  4. Add the translation keys.
- **Document upload** works the same way, with a `navigationURL` like `/bahmni-v2/patient-documents/{uuid}?encounterType=RADIOLOGY&topLevelConcept=All Radiology orders`. Legacy took those two values from the page query string; the `apiList` placeholders have no query value, so each tab writes them in its own `navigationURL` (see "Not built yet").
- **Out of scope:** the ADT Ward List tab, which legacy injects by moving DOM nodes.

## 7. Backend scope

**No change needed.**

<!-- prettier-ignore -->
| Purpose | Request |
|---|---|
| Queue (SQL) | `GET /openmrs/ws/rest/v1/bahmnicore/sql?q=<query>&v=full&location_uuid=..&provider_uuid=..[&additionalParams=..]` |
| FHIR lists | `GET /openmrs/ws/fhir2/R4/<Resource>?...` |
| _Advanced Search_ tab | `POST /openmrs/ws/rest/v1/patient/search` (existing `commonSearch`) |
| _All_ tab | `GET /openmrs/ws/rest/v1/bahmni/search/patient/lucene?...` and `GET .../bahmni/search/patient?...` (existing `defaultSearch`) |

- `q` can name **any** global property whose value is SQL; there is no prefix restriction, and an unknown name fails with "No such query". By convention `emrapi.sqlSearch.*` queries return patient lists and `*.sqlGet.*` queries fetch other data.
- **Every request parameter becomes a `${placeholder}` in the SQL.** The backend adds `visit_location_uuid` (derived from `location_uuid`) and `user_locale`. `additionalParams` is parsed as JSON (a list of tests) and expands a `${testName}` placeholder, as in the wiki's high-risk patients queue.
- `location_uuid` is required, and `provider_uuid` is required by provider-scoped queries; the config sends both with `{locationUuid}` and `{providerUuid}`.
- An unknown query or a missing required parameter returns **HTTP 500 with an HTML body**; an unauthenticated call returns 401 JSON, which the shared client turns into a redirect to login. The widget must show a generic translated error, never the body.
- A queue query should return `name`, `identifier`, `uuid` (links and the patient image), `activeVisitUuid` and `hasBeenAdmitted` (bed icon), as the wiki documents. A column can be shown only if the query returns it. The SQL text is readable at `GET .../bahmnicore/sql/globalproperty?property=<query>`.
- Queries differ in what makes a patient appear. _Active_ uses the visit location; _My Patients_ needs an encounter by the current provider; _PatientsByLocation_ needs an encounter at the login location.
- **`commonSearch` contract.** The tab posts `{ entity, criteria, meta }`, and the endpoint supports only the `patient` entity. Fields: `names.givenName`, `names.familyName`, `gender`, `birthdate` and `dateCreated` (`ge` and `le` for dates), plus `identifiers` and `attributes` with a `keyType` (the identifier type or person attribute type uuid) that the widget turns into `.kind` and `.value` conditions. Matching is exact (`eq`), and the name check is case-insensitive. Leave `locationAware` unset: the widget would add a `location.uuid` condition, which this endpoint rejects as an unknown field.
- **`defaultSearch` contract.** Each `customAttributes` entry adds one option to the attribute dropdown. A `person` entry searches the `fields` as person attributes and an `address` entry searches them as address fields, through `GET /openmrs/ws/rest/v1/bahmni/search/patient`. The name and ID box uses `bahmni/search/patient/lucene`. `Locality` and `Village` are the `address2` and `city_village` fields.

## Changes alongside

<!-- prettier-ignore -->
| # | Change | Status |
|---|---|---|
| C1 | `DataTable`: opt-in "empty values last" sorting; translated pagination and search labels. The default-pagination footer now spans the full width | Footer done; sorting and labels open |
| C2 | `order` on the shared `Extension` type and the clinical schema; the page sorts the tabs by `order` | Done |
| C3 | Count in the tab label through `SearchWidgetProps.onCountChange`; optional `isActive` so a tab can refetch when it is selected | Count done; `isActive` open |
| C4 | Config handoff from `searchView`, inline `config`, registration schema `config` | Dropped: each widget loads its own `configUrl` (decision 3) |
| C5 | `apiList`: widget, `schema.json`, placeholder resolver, row extraction, search bar, photo field; `ResultsTable` extras (`id`, `title`, `emptyStateMessage`, `defaultPageSize`, image cell); the request uses `get` directly | Done |
| C6 | Clinical config in `standard-config` and `clinic-config`: tab extensions, config files, labels (legacy `MODULE_LABEL_*` keys reused; `PATIENT_QUEUE_COLUMN_*` and Advanced Search labels added, English and Spanish) | Done |
| C7 | Default search parity for the _All_ tab (search is out of scope for BAH-5069): auto-open when exactly one result, `filterOutAttributeForAllSearch`, primary identifier name in the placeholder | Open |
| C8 | Home: the Clinical tile becomes `clinicalNew` (`/bahmni-v2/clinical/`, `app:clinical`) and `clinicalLegacy` (the old queue, `app:legacy-clinical`), as registration and appointments are split; the privilege is added to `privileges.csv` | Done |
| C9 | The queue page header shows the user menu (`UserGlobalAction`), and the consultation page breadcrumb "Clinical" opens the new queue | Done |

## Consequences and risks

- New queue tabs, in any app, become a config edit, and legacy tabs move over with the same key names where they still apply.
- **Hidden tabs still load.** Carbon mounts every tab panel at start, so each list tab fetches immediately and refreshes on its own timer. That is also why every count appears at once. Legacy also re-fetched on tab select; `apiList` refreshes only on its timer. Tabs that build the same request share one call through React Query (legacy made 6 calls for 3 distinct queries).
- **Page resets on refresh.** `DataTable` returns to page 1 when its rows change. React Query keeps the same rows when data is unchanged, so this only happens on real changes.
- **Row ids.** SQL rows carry no `id`, so the table gives each row a new random one whenever the list is evaluated: on a refresh and while typing in the search bar. Photos stay matched to their rows, because each address comes from that row's own `uuid`, but they may reload.
- **Photos.** Each visible row makes one image request. A failed request shows a grey box for that row only.
- **Value types:** SQL returns `hasBeenAdmitted` as the string `"true"` or `"false"`; the _All_ search returns a boolean. Handle both.
- The row `Status` that legacy stores on the root scope for ADT is Angular-only and is not carried; ADT would pass it in the URL when it migrates.
- **A misspelled widget name** (for example `defaultSerch`) shows "widget not registered" in that tab, because `searchHandler` only ever names a widget.
- **A bad config** (unknown key, unknown `{name}`, duplicate or unknown action) is shown as an error in that tab only; the other tabs and the app keep working. A schema that cannot compile under Ajv 2019 fails the same way, in every tab of that widget.
- **A query the backend rejects** (HTTP 500) shows a translated error in that tab.
- **Legacy access.** Splitting the Clinical tile moves the old queue behind `app:legacy-clinical`; roles that should keep it need that privilege, as with the registration and appointments legacy tiles.
- Links to legacy Angular pages cause a full page load until those apps migrate.
- **ADT _To Acknowledge_** uses `emrapi.sqlSearch.toAcknowledgeNotes`, defined in `standard-config` `gp_ipd.xml`. It is empty on environments that have not loaded the IPD global properties.

## Not built yet

<!-- prettier-ignore -->
| Legacy behaviour or option | Why it is open |
|---|---|
| Notifications tab (`view: "custom"`, `templateUrl`) | Needs a custom view registry; legacy used an AngularJS HTML template |
| Tile view | Waits for the BAH-5256 design |
| _All - Legacy_ tab | `defaultSearch` opens links through the router, which would add the base name to a legacy URL |
| Empty values last when sorting | `DataTable` needs an opt-in for it (C1) |
| Translated pagination and search labels | `DataTable` uses Carbon's English defaults (C1) |
| `newTab`, `targetedTab` | The table renders plain links without a target |
| Name cell with the bed icon (`type: "name"`) | Accepted by the schema, not rendered |
| Restore the last selected tab; refetch on tab select (`isActive`) | Not in the tab view yet |
| Object `additionalParams` | A value is sent as text, so an object is not converted to JSON |
| Page query values as placeholders (document upload's `encounterType`) | The placeholder list has no query value |
| `configName` tab sets such as Programs | No list page route for them yet |

## Open points

1. **Tab ids and sets:** the shipped ids are readable (`bahmni.clinical.v2.search.activePatients`), not the legacy ones (`allActivePatients` is really "Active - Legacy"). The list page route for `configName` tab sets such as Programs is open.
2. **Order of the "Not built yet" items:** the Notifications custom view and the legacy All link are the two a clinic is likeliest to need first. The rest are small and independent.
3. **Paging, actions and tiles:** server-side paging for APIs that support it; a future `actions[].type` for requests such as start visit; the tile design (BAH-5256 has no content yet).

## Alternatives rejected

<!-- prettier-ignore -->
| Alternative | Why |
|---|---|
| One shared `patientQueue.json` with a `tabs` list and `ids` | Needs a tab lookup, a merge step and nested config; one flat file per widget is exactly that widget's config |
| All config inline in `extensionParams` | Columns and criteria make it long, and registration's strict schema rejects extra keys |
| Inline `config` handed to widgets by `searchView` | No shipped tab needs it, it adds a prop and a registration schema change, and the existing widgets already load their own `configUrl` |
| One generic widget for all three, with the request body in config | The backends differ: `patient/search` needs a criteria body and answers HTTP 400 to an empty optional criterion sent without `value`; `defaultSearch` calls two GET endpoints. A generic body-driven widget cannot build these |
| `method`, `body` and `headers` in the `apiList` config | Every shipped queue tab is a GET. The widget sends again on refresh, so a write is unsafe. A write such as start visit needs a visit type, a visit location lookup (it differs from the login location), a double-submit guard, a notification and audit, so it belongs to a future `actions[].type`. Login is the browser cookie, so headers add nothing |
| Placeholders for the session, cookies or `localStorage` (`{session.x}`, `{cookies.x}`) | Exposes more than the widget needs; a fixed list of four names is checked at config load |
| Name the widget `sqlSearch` or `sqlHandler` | The widget also lists FHIR and any other GET API |
| Name the widget `patientQueue` | The queue is the whole page with all its tabs, not one widget |
| Treat any unregistered `searchHandler` as a SQL query | A misspelled widget name would run as a failing SQL call |
| Reuse the `commonSearch` widget for list tabs | It is a criteria search that posts to `patient/search`; a list tab has no criteria. `apiList` reuses its config style and its `ResultsTable`, not the widget |
| Refactor `defaultSearch` to the `commonSearch` style now | It rewrites a production widget and registration's config; it can follow later |
| `SortableDataTable` | No filtering, which BAH-5069 requires |
| The widget adds `/bahmni-v2` to router-style paths in config | A second rule that no other widget has, and it needs a guess about which paths are legacy. Config holds the complete path, as for `commonSearch` and the dashboards |
| Router navigation for table links | The table is shared with `commonSearch`; changing its links changes every consumer. Plain links match legacy and the dashboards |
| A draft-07 `$schema` in the widget schema | `getConfig` compiles with Ajv 2019, which cannot resolve it; every tab of the widget then shows a config error |
| Server-side pagination | The SQL endpoint has no paging; needs a backend change |
| Trim legacy keys nobody ships | The code supports them, so implementers may use them |
| Build print and fetch settings now | No shipped use; can be added later without changing existing configs |
