# ADR: Patient Queues in bahmni-apps-frontend

<!-- prettier-ignore -->
|  |  |
|---|---|
| **Status** | Proposed |
| **Jira** | BAH-5258 (parent BAH-5068; informs BAH-5069 and BAH-5256) |
| **Scope** | Clinical app first; the widgets and services are reusable by other apps |

## Context

The legacy Angular "Patient Queue" page is one shared module (`common/patient-search`) used by six apps: clinical, adt, ipd, ot, document-upload and orders. Each tab is an `org.bahmni.patient.search` entry in the app's `extension.json`; shared settings sit in `app.json`. Opening a tab runs `GET /openmrs/ws/rest/v1/bahmnicore/sql?q=<query>&location_uuid=..&provider_uuid=..`; clicking a patient opens `forwardUrl`.

The clinical React app already has the tab framework: a list page that reads `extensions[]` from `clinical/v2/app.json`, `searchView` (one tab per extension), a widget registry with `defaultSearch` and `commonSearch`, `DataTable`, and `getConfig` for validated config. What is missing is a widget for the list tabs that call an API, and the tabs config in `clinical/v2/app.json`, which has no `extensions` yet (the clinical list page shows "No extensions configured").

In React the queue is the whole page; each tab is a widget. The tab widgets are `apiList` (new, a list from a GET API), `defaultSearch` (name or ID search) and `commonSearch` (criteria search). They differ too much in shape to share one widget, so each tab has its own config, in its own file or inline. `apiList` is written in the style of `commonSearch` (`url`, `resultFields`, `actions`), so the two configs read alike.

**Goal:** a v2 config that supports **everything the legacy config supported**, with the same key names wherever possible, so a legacy tab moves over with few edits. Parity is measured against what the legacy code reads (15 `extensionParams` keys, 6 `app.json` keys, plus built-in behaviour), not only against the shipped samples, because implementers' own configs may use any of them.

## Decisions

1. **One `apiList` widget** in `@bahmni/widgets`, registered in the existing registry next to `defaultSearch` and `commonSearch`. It lists rows from a configured GET API: the SQL queue first, FHIR lists too. It has no search box. Clinical goes first.
2. **One config file per widget:** `myPatientsConfig.json` (and one per distinct list tab), `commonSearchConfig.json`, `defaultSearchConfig.json`. There is no shared file and no tab lookup: the page gives each tab its own config.
3. **Inline config when it is small.** `extensionParams.config` replaces `configUrl`; exactly one of the two is set. Registration's strict schema gets a `config` key.
4. **`searchHandler` is always a widget key** (`apiList`, `defaultSearch`, `commonSearch`). The SQL query name moves into `params.q`. A misspelled widget shows "widget not registered", not a failing SQL call.
5. **`apiList` config follows `commonSearch`:** `url`, `pageSize`, `resultFields` (JSONata `expression`) and `actions` (`navigate` with `navigationURL`). Legacy `forwardUrl` and `links` become actions.
6. **GET only, driven by config.** `url` and `params`; no `method`, `body` or `headers`. Every shipped queue tab is a GET, and the widget sends the request again on refresh, so only a read is safe. `{name}` placeholders come from a fixed, case-sensitive list: `locationUuid`, `providerUuid`, `patientUuid`, `today`. An unknown name is a config error.
7. **`view` supports `table`, `tile` and `custom`.** Table is built first; tile (needs the BAH-5256 design) and custom follow. An unbuilt view renders as a table, so config written today keeps working.
8. **Sort, filter and paging run in the browser** with `DataTable`, because the SQL endpoint has no sort or paging. Legacy rules are kept: every column sortable, empty values last, filter on `searchColumns`.
9. **No backend change.** The queue calls the same `bahmnicore/sql` endpoint as the Angular page, and FHIR lists use the existing FHIR endpoints. The frontend never builds or edits SQL; it sends only the query name.
10. **Deferred:** print (`showPrint`, `printHtmlLocation`), the `patientSearch.*` fetch settings, and refactoring `defaultSearch` to the `commonSearch` style. Each can be added later without changing existing configs.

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
| `view` | `view` | Same | `table`, `tile`, `custom`; legacy default was `tile`; table is built first |
| `templateUrl` | `customView` | Renamed | Name of a registered React view, with `view: "custom"` |
| `forwardUrl` | `actions[].navigationURL` | Moved | Attached to a column with `action`. `{{patientUuid}}` becomes `{uuid}`, `{{visitUuid}}` becomes `{activeVisitUuid}`; any SQL column works |
| `links`, `linkColumn` | An action with `newTab`, on that column | Changed | The map of URL by cell value has no shipped use and is not carried |
| `targetedTab` | `targetedTab` | Same | Now a key on the action; opens the named window. The legacy title and reload step is not carried |
| `searchColumns` | `searchColumns` | Same | Restricts the filter box to these result fields, by `translationKey`. Legacy matched identifier and name when it was not set; v2 matches every column |
| `refreshTime` | `refreshTime` | Same | Seconds; 0 or absent means no refresh |
| `additionalParams` | `params.additionalParams` | Moved | A string, or an object sent as JSON, as Angular did |
| `showPrint`, `printHtmlLocation` | - | Deferred | No shipped use, and no list template exists (decision 10); a legacy tab that sets them loses the Print button until print is added |
| `extension-<name>.json` | `configName` | New | Tab sets such as Programs and the wiki's Data Quality Dashboard (`extension-dataintegrity.json`); the list page route is open point 3 |
| `forwardButtonTitle`, `tabularViewHeadingOrder`, `searchParams` | - | Not carried | Never read, or mapped and never used |
| `ignoredTabularViewHeadings` (app.json) | - | Not needed | Columns are declared in `resultFields`, so nothing needs hiding |
| `identifierHeadings` (app.json) | `action` on a result field | Changed | A field with an `action` renders as a link |
| `iconAttribute` (app.json) | - | Deferred | Not used in `standard-config` or `clinic-config` |
| `preferExtraIdInSearchResults` (app.json) | - | Phase 2 | Belongs to the tile view; shipped as `true` in `clinic-config` |
| `patientSearch.*` (app.json) | - | Deferred | `debounceSearch` and `serializeSearch` are shipped as `false`, `fetchDelay` is the 2000 ms default; nothing in React reads them (decision 10) |
| `filterOutAttributeForAllSearch` (app.json) | `defaultSearch` config | Later | A default search feature; see C7 |

## 2. Config contract

### 2.1 Tabs in app.json

Tabs go in `clinical/v2/app.json` under `extensions`. The page reads everything outside `extensionParams` (label, privilege, order). `extensionParams` holds two things: `searchHandler` (the widget key) and exactly one of `configUrl` (a file) or `config` (inline). The tab `id` only has to be unique.

The four tabs below are the standard clinical set: My Patients and Admitted (`apiList`, a file each), Advanced Search (`commonSearch`, a file) and All (`defaultSearch`, inline, because it needs only a link target):

```json
[
  {
    "id": "bahmni.clinical.v2.search.myPatients",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "PATIENT_QUEUE_TAB_MY_PATIENTS",
    "requiredPrivileges": ["app:clinical"],
    "order": 4,
    "extensionParams": {
      "searchHandler": "apiList",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/myPatientsConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.admitted",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "PATIENT_QUEUE_TAB_ADMITTED",
    "requiredPrivileges": ["app:clinical"],
    "order": 5,
    "extensionParams": {
      "searchHandler": "apiList",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/admittedPatientsConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.commonSearch",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "ADVANCED_SEARCH_LABEL",
    "requiredPrivileges": ["app:clinical"],
    "order": 6,
    "extensionParams": {
      "searchHandler": "commonSearch",
      "configUrl": "/bahmni_config/openmrs/apps/clinical/v2/extensions/commonSearchConfig.json"
    }
  },
  {
    "id": "bahmni.clinical.v2.search.all",
    "extensionPointId": "org.bahmni.clinical.v2.search",
    "translationKey": "PATIENT_QUEUE_TAB_ALL",
    "requiredPrivileges": ["app:clinical"],
    "order": 7,
    "extensionParams": {
      "searchHandler": "defaultSearch",
      "config": {
        "patientDetailUrl": "/bahmni-v2/clinical/{{patientUuid}}"
      }
    }
  }
]
```

- **File or inline.** `config` is the widget's own config: an object for `apiList` and `defaultSearch`, an array for `commonSearch`. Use inline for a few lines, for example `{ "view": "custom", "customView": "notifications" }`; use a file when columns or criteria make it long. Tabs with the same config point at the same file.
- **The rest of the legacy tabs** convert the same way: one extension per tab, and one config file per distinct list tab. The two Programs tabs carry `configName: "programs"`. Legacy twins such as _Active - Legacy_ get their own file whose `navigationURL` is the absolute legacy URL.
- **Schemas.** Clinical's `extensionParams` already allows extra keys, so these entries pass today; only `order` is typed (2.7). Registration's `extensionParams` allows only `searchHandler` and `configUrl`, so it gets a `config` key (2.7).

### 2.2 apiList config (list tabs)

`clinical/v2/extensions/myPatientsConfig.json`. The same call the Angular page makes, with `commonSearch`-style `resultFields` and `actions`:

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
  "pageSize": 10,
  "refreshTime": 30,
  "resultFields": [
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_IDENTIFIER",
      "expression": "identifier",
      "enableSort": true,
      "action": "openPatient"
    },
    {
      "translationKey": "PATIENT_QUEUE_COLUMN_NAME",
      "expression": "name",
      "type": "name",
      "enableSort": true,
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

_Admitted_ uses the same file with `params.q` set to `emrapi.sqlSearch.admittedPatients` and no `refreshTime`.

<!-- prettier-ignore -->
| Key | Meaning |
|---|---|
| `view` | `table`, `tile` or `custom`; table is built first |
| `customView` | Required with `view: "custom"`: the name of a registered React view, for example Notifications. A custom tab needs no `url` |
| `url` | Required for `table` and `tile`. A path starting with `/`, no host; may hold `{name}` placeholders |
| `params` | Query parameters added to the URL. Empty values are dropped; an object value is sent as JSON (legacy `additionalParams`); an array is sent as repeated parameters |
| `requires` | Names from 2.3 that must have a value, otherwise the request is not sent |
| `response.rows` | JSONata path to the rows. Not needed for SQL, which returns a bare array; `entry.resource` for a FHIR Bundle; `results` for `patient/search` |
| `pageSize` | Required. Rows per page, in the browser |
| `refreshTime` | Seconds between refreshes; 0 or absent means none |
| `resultFields` | Required. The columns, with the same keys as `commonSearch` (`translationKey`, `expression`, `enableSort`, `sortOrder`, `action`, `transform`), plus `type: "name"` (`apiList` only) for the clickable name cell with the bed icon |
| `actions` | `navigate` actions: `key`, `type`, `navigationURL`, optional `requiredPrivileges`, `newTab`, `targetedTab`. A result field names one with `action` |
| `searchColumns` | Result fields, by `translationKey`, that the filter box matches |

- **Schema.** `apiList` gets its own `schema.json`. It rejects unknown keys, so `method`, `body` and `headers` are config errors. `url`, `pageSize` and `resultFields` are required unless `view` is `custom`, which requires `customView`. `url` must start with `/` but not `//`. `requires` takes only the names in 2.3.
- **Action check.** JSON Schema cannot express that action keys are unique and that every `action` on a field names an existing action. The widget runs the same check `commonSearch` runs (`validateConfigForActions`); a failure is a config error in that tab.
- **One action, many fields.** An action is defined once in `actions` and referenced by its `key` from any number of fields: in the example, identifier and name both use `openPatient`. Keys are unique so a reference is never ambiguous.
- **Click target.** `navigationURL` placeholders are JSONata over the row, in single braces: `{uuid}`, `{activeVisitUuid}`, any column the query returns. `defaultSearch` keeps its own `{{patientUuid}}` syntax in `patientDetailUrl`.

### 2.3 Request rules: where values go, and which names exist

`url` and `params` may hold `{name}` placeholders. The names are a fixed list, case-sensitive:

<!-- prettier-ignore -->
| Name | Comes from | Note |
|---|---|---|
| `locationUuid` | `getUserLoginLocation()` (the login location cookie) | exists today |
| `providerUuid` | `useActivePractitioner()` | exists today |
| `patientUuid` | `usePatientUUID()` (route `/:patientUuid`) | exists today; patient screens only |
| `today` | the local date, `yyyy-MM-dd` (for example FHIR `date=ge{today}`) | new; local time, not UTC |

- **Names are exact.** `{locationUuid}` works; `{locationuuid}`, `{session.locationUuid}` and `{cookies.x}` do not. The widget checks every `{name}` when the config loads and shows a config error that names the unknown word. Without the check, a typo such as `{locationuuid}` is dropped silently and the SQL endpoint answers HTTP 500.
- **Never exposed:** cookies, `localStorage` and the page object. The login cookie (`JSESSIONID`) is HttpOnly and the browser sends it by itself. Of the cookies the app reads (`bahmni.user` and `bahmni.user.location`), only the login location is offered, as `locationUuid`.
- **Where a value goes.** In the `url` path or query (`/Patient/{patientUuid}`, `/Encounter?patient={patientUuid}`) a missing value stops the request. In `params` a missing value drops the parameter, so add `requires` to stop the request instead: without it, a missing `patientUuid` sends `/Encounter` with no patient filter and returns every encounter.
- **Values are URL-encoded.** A value such as `x&location=ALL` stays one value.
- **No headers.** Login is the browser cookie, and the endpoints used return the same rows with or without `Accept` headers.
- **Proposal.** The context object, the name check and `requires` are new in this ADR. The queue page has no patient in its route, so `patientUuid` applies to patient screens. Another name is added only when a real need appears.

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
  "searchColumns": [
    "PATIENT_QUEUE_COLUMN_NAME",
    "PATIENT_QUEUE_COLUMN_VISIT_TYPE"
  ],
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
        "id": "identifier",
        "field": {
          "key": "identifiers",
          "keyType": "d3153eb0-5e07-11ef-8f7c-0242ac120002"
        },
        "translationKey": "PATIENT_QUEUE_CRITERION_IDENTIFIER",
        "input": {
          "kind": "text",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_IDENTIFIER_PLACEHOLDER"
        }
      },
      {
        "id": "phone",
        "field": {
          "key": "attributes",
          "keyType": "a384873b-847a-4a86-b869-28fb601162dd"
        },
        "translationKey": "PATIENT_QUEUE_CRITERION_PHONE",
        "input": {
          "kind": "text",
          "placeholderTranslationKey": "PATIENT_QUEUE_CRITERION_PHONE_PLACEHOLDER"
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

The identifier type uuid is the standard environment's `Patient Identifier` and the phone uuid is its `phoneNumber` attribute type; both differ per installation. Backend rules are in section 7.

### 2.6 defaultSearch config (All tab)

`clinical/v2/extensions/defaultSearchConfig.json`. The existing `defaultSearch` config; its schema does not change:

```json
{
  "patientDetailUrl": "/bahmni-v2/clinical/{{patientUuid}}",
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
| `patientDetailUrl` | Where a result opens. Default `/registration/patient/{{patientUuid}}`; clinical sets `/bahmni-v2/clinical/{{patientUuid}}` (BAH-5069 requires the queue to open the consultation) |
| `customAttributes[]` | One entry per option in the attribute dropdown |
| `type` | `person` (person attribute) or `address` (address field); the schema also allows `program` and `appointment` |
| `fields` | Attribute or address field names that are searched |
| `expectedFields[]` | Result columns (`field`, `translationKey`); a value shows only if its `field` is also in `fields` |
| `appointment[]` | Same entry shape, for appointment search |

With only a link target, use the inline form shown in 2.1: `"config": { "patientDetailUrl": "/bahmni-v2/clinical/{{patientUuid}}" }`. The name and ID box is always present. The clinical app does not bundle the `REGISTRATION_PATIENT_SEARCH_*` labels used here, so they are added to the clinical translations (C6).

### 2.7 Schema changes

Clinical: type `order` on the extension (clinical already accepts the entries; this makes the key explicit):

```diff
--- a/apps/clinical/src/providers/clinicalConfig/schema.json
+++ b/apps/clinical/src/providers/clinicalConfig/schema.json
@@ -237,6 +237,7 @@
           "extensionPointId": { "type": "string" },
           "translationKey": { "type": "string" },
           "icon": { "type": "string" },
+          "order": { "type": "number" },
           "requiredPrivileges": {
             "type": "array",
             "items": { "type": "string" }
```

Registration: add `config` (object or array), and reject `config` together with `configUrl`:

```diff
--- a/apps/registration/src/providers/registrationConfig/schema.json
+++ b/apps/registration/src/providers/registrationConfig/schema.json
@@ -17,8 +17,13 @@
         "configUrl": {
           "type": "string",
           "description": "Config URL for the search widget"
+        },
+        "config": {
+          "type": ["object", "array"],
+          "description": "Inline widget config; use instead of configUrl"
         }
-      }
+      },
+      "not": { "required": ["configUrl", "config"] }
     },
     "actionExtensionParams": {
       "type": "object",
```

**Why the app schema stays loose:** a validation failure there breaks the whole app. Each widget validates its own config with its own schema (Ajv, as `getConfig` does), so one bad tab shows an error in that tab only.

## 3. Widget contract

`SearchWidgetProps` today holds `extensionParams` (`searchHandler`, `configUrl`). New in this ADR: `SearchExtensionParam` gets `config` (object or array), and `SearchWidgetProps` gets an optional `config`, the tab's config already loaded by `searchView`:

- `searchView` reads `extensionParams.config` when it is set, otherwise fetches `extensionParams.configUrl` (React Query caches per URL), and passes the result to the widget as `config`.
- The widget validates `config` with its own schema. The config service exports only `getConfig` today, so its validator must be exported (C4). A bad config shows an error in that tab only.
- `defaultSearch` and `commonSearch` use `config` when it is present and otherwise load their own `configUrl` as today, so registration's search pages keep working unchanged.

To add a widget:

1. Create the component in `packages/bahmni-widgets/src/search/<name>/` with its own `schema.json`.
2. Validate the `config` prop with that schema, and run any check the schema cannot express.
3. Register it in `<name>/index.ts`: `registerSearchWidget({ key: '<name>', component: Widget })`, and import that folder from `search/index.ts` so it loads.
4. Add an extension to the app's `v2/app.json` with `extensionParams: { searchHandler: '<name>', configUrl }` or `{ searchHandler: '<name>', config }`.
5. Add the tab label and all widget text keys to `apps/<app>/public/locales/locale_en.json`.
6. Set `requiredPrivileges` on the extension. Tabs the user cannot access are hidden.
7. Test it by registering it in a test, as `apps/clinical/src/pages/list/extensions/searchView/__tests__/index.test.tsx` does, and call `clearSearchWidgetRegistry()` afterwards.

The `apiList` widget lives in `packages/bahmni-widgets/src/search/apiList/`: the component, `schema.json`, and the placeholder resolver. It reuses `resolveNavigationURL` from `commonSearch`. It calls a new `fetchApiList()` in `packages/bahmni-services/src/apiListService/`, which builds the GET from the config with the shared API client.

## 4. Table, columns, sorting, pagination, links

- **Table first.** `view` defaults to `table`; `tile` (avatar, bed icon, icons, infinite scroll) and `custom` (for example Notifications, a micro-frontend today) follow without changing existing configs.
- **Columns** are declared in `resultFields`, in order. A missing value stays empty in the row data; a dash is added only when rendering (`commonSearch` stores `-` in the data, which would break empty-last sorting).
- **Sorting:** per column with `enableSort`; `sortOrder` sets the starting direction. Rows keep server order until a header is clicked. Empty values sort last in both directions, as legacy did and BAH-5069 requires. The current `DataTable` puts them first when ascending, so it needs an opt-in fix (C1).
- **Filtering:** the filter box matches `searchColumns`, or every column when it is not set.
- **Pagination:** client-side over the full response; `pageSize` is required.
- **Built-in behaviour kept from legacy:** the tab count `(n)` (the filtered count while typing), Enter with one match in the filter box opens the patient, the last selected tab is restored, and the name cell with its bed icon (`type: "name"`).
- **Print is deferred.** Legacy `showPrint` shows a Print button that renders an Angular HTML file (`printHtmlLocation`) from the rows on screen. Neither key is used in `standard-config` or `clinic-config`; the only known use is the wiki's Data Quality Dashboard. The template service and `DocumentPrintButton` already exist, but no list template does and no search widget passes rows to the button. If needed later, a `printOptions` key can be added to `apiList` without changing existing configs: it would reuse `DocumentPrintButton`, send the filtered and sorted rows as `data` through `getRenderData`, and render a new list template registered in `templates.json`. Until then the browser's print covers the rare case.
- **One row per patient** is the query's job. The widget does not de-duplicate.
- **Links:** `navigationURL` is filled from the row (the page query string is added for document upload, which needs `encounterType` and `topLevelConcept`), and every value is URL-encoded. If a value is missing, the cell is plain text, never a broken URL (the legacy `formatUrl` returns `.../undefined`). A URL starting with `/bahmni-v2/` navigates inside the app; any other `/...` or `https://...` is a full page load; `#` and `//host` are rejected. This is the router-versus-full-page idea of the existing search results code, adapted to the base path and to legacy Angular links.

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
  2. Add the tab extensions to the app's `v2/app.json`, each with a config file or an inline `config`.
  3. Check that app's config schema accepts `searchHandler` and `configUrl` or `config` in `extensionParams` (clinical does; registration after 2.7).
  4. Add the translation keys.
- **Document upload** works the same way, with a `navigationURL` like `/bahmni-v2/patient-documents/{uuid}?encounterType={encounterType}&topLevelConcept={topLevelConcept}`; the two values come from the page query string.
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

## Changes needed alongside

<!-- prettier-ignore -->
| # | Change |
|---|---|
| C1 | `DataTable`: opt-in "empty values last" sorting; per-column global filter for `searchColumns` |
| C2 | `order` on the shared `Extension` type and the clinical schema; the tabs component sorts by `order` (the list page does not today) |
| C3 | Tabs component: count badge in the tab label; optional `isActive` prop so a tab can refetch when it is selected |
| C4 | Config handoff: `config` on `SearchExtensionParam` and `SearchWidgetProps`; `searchView` loads the inline or `configUrl` config and passes it; `defaultSearch` and `commonSearch` accept it; the config service exports its schema validator; registration schema gets `config`; the list page adds `configName` |
| C5 | `apiList`: widget, `schema.json`, placeholder resolver, `fetchApiList()`; reuse `resolveNavigationURL` |
| C6 | Clinical config in `standard-config` and `clinic-config`: tab extensions, the config files, locale keys (including the `REGISTRATION_PATIENT_SEARCH_*` labels) |
| C7 | Default search parity for the _All_ tab (tracked separately, search is out of scope for BAH-5069): auto-open when exactly one result, `filterOutAttributeForAllSearch`, primary identifier name in the placeholder |

## Consequences and risks

- New queue tabs, in any app, become a config edit, and legacy tabs move over with the same key names where they still apply.
- **Hidden tabs still load.** Carbon mounts every tab panel at start, so each queue tab fetches immediately and refreshes on its own timer. Legacy also re-fetched on tab select; `isActive` lets the widget do the same. Tabs that build the same request share one call through React Query (legacy made 6 calls for 3 distinct queries).
- **Page resets on refresh.** `DataTable` returns to page 1 when its rows change. React Query keeps the same rows when data is unchanged, so this only happens on real changes.
- **Value types:** SQL returns `hasBeenAdmitted` as the string `"true"` or `"false"`; the _All_ search returns a boolean. Handle both.
- The row `Status` that legacy stores on the root scope for ADT is Angular-only and is not carried; ADT would pass it in the URL when it migrates.
- **A misspelled widget name** (for example `defaultSerch`) shows "widget not registered" in that tab, because `searchHandler` only ever names a widget.
- **A bad config** (unknown key, unknown `{name}`, duplicate or unknown action) is shown as an error in that tab only; the other tabs and the app keep working.
- **A query the backend rejects** (HTTP 500) shows a translated error in that tab (open point 1).
- **Registration** must get the `config` key (2.7) before any registration tab uses inline config; until then its schema rejects it.
- Links to legacy Angular pages cause a full page load until those apps migrate.
- **ADT _To Acknowledge_** uses `emrapi.sqlSearch.toAcknowledgeNotes`, defined in `standard-config` `gp_ipd.xml`. It is empty on environments that have not loaded the IPD global properties.

## Open points

1. **Rejected query:** show an error in that tab (proposed), or fall back to the default search? A silent fallback hides misconfiguration.
2. **Widget name:** `apiList` is proposed, because the widget lists rows from a GET API and has no search box. `sqlSearch` would be wrong for the FHIR examples, and `listSearch` suggests a search box.
3. **Tab ids and sets:** keep the legacy ids (`allActivePatients` is really "Active - Legacy") or use readable ids? And the list page route for `configName` tab sets such as Programs.
4. **Paging, actions and tiles:** server-side paging for APIs that support it; a future `actions[].type` for requests such as start visit; and the tile design (BAH-5256 has no content yet).

## Alternatives rejected

<!-- prettier-ignore -->
| Alternative | Why |
|---|---|
| One shared `patientQueue.json` with a `tabs` list and `ids` | Needs a tab lookup, a merge step and nested config; one flat file per widget is exactly that widget's config |
| All config inline in `extensionParams` | Columns and criteria make it long, and registration's strict schema rejects extra keys; inline stays for small configs |
| One generic widget for all three, with the request body in config | The backends differ: `patient/search` needs a criteria body and answers HTTP 400 to an empty optional criterion sent without `value`; `defaultSearch` calls two GET endpoints. A generic body-driven widget cannot build these |
| `method`, `body` and `headers` in the `apiList` config | Every shipped queue tab is a GET. The widget sends again on refresh, so a write is unsafe. A write such as start visit needs a visit type, a visit location lookup (it differs from the login location), a double-submit guard, a notification and audit, so it belongs to a future `actions[].type`. Login is the browser cookie, so headers add nothing |
| Placeholders for the session, cookies or `localStorage` (`{session.x}`, `{cookies.x}`) | Exposes more than the widget needs; a fixed list of four names is checked at config load |
| Name the widget `sqlSearch` or `sqlHandler` | The widget also lists FHIR and any other GET API |
| Name the widget `patientQueue` | The queue is the whole page with all its tabs, not one widget |
| Treat any unregistered `searchHandler` as a SQL query | A misspelled widget name would run as a failing SQL call |
| Reuse the `commonSearch` widget for list tabs | It is a criteria search that posts to `patient/search`; a list tab has no criteria. `apiList` reuses its config style, not the widget |
| Refactor `defaultSearch` to the `commonSearch` style now | It rewrites a production widget and registration's config; it can follow later |
| `SortableDataTable` | No filtering, which BAH-5069 requires |
| Server-side pagination | The SQL endpoint has no paging; needs a backend change |
| Trim legacy keys nobody ships | The code supports them, so implementers may use them |
| Build print and fetch settings now | No shipped use; can be added later without changing existing configs |
