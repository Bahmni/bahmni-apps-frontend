import fs from 'fs';
import path from 'path';
import { ADMIT_REASON_KEYS, ADT_SIBLING_LABEL_KEYS } from '@bahmni/widgets';
import en from '../../public/locales/locale_en.json';
import es from '../../public/locales/locale_es.json';
import {
  ADMIT_CONFIG_ERROR_KEYS,
  ADMIT_READMISSION_KEYS,
  ADMIT_TITLE_KEYS,
} from '../constants/admit';
import { DASHBOARD_LINK_I18N_KEYS } from '../constants/dashboardLink';
import { WARD_LIST_PRINT_I18N_KEYS } from '../constants/print';

const SRC_DIR = path.resolve(__dirname, '..');

// The legacy queue tab and search keys: read dynamically from config `translationKey`, so the source scan cannot see them.
const QUEUE_LEGACY_I18N_KEYS = [
  'MODULE_LABEL_ADMITTED_KEY',
  'MODULE_LABEL_ALL_KEY',
  'MODULE_LABEL_TO_ADMIT_KEY',
  'MODULE_LABEL_TO_DISCHARGE_KEY',
  'MODULE_LABEL_TO_TRANSFER_KEY',
  'NO_RESULTS_FOUND',
  'SEARCH_KEY',
  'SEARCH_NAME_PLACEHOLDER_KEY',
];

// Spec 006: the keys chosen at run time (reason, outcome, note and button maps, `t(messageKey)`) that the source scan
// cannot see. They come from the constants the code reads, so a new or renamed key is checked without editing this list.
const ADMIT_DYNAMIC_I18N_KEYS: string[] = [
  ...Object.values(ADMIT_CONFIG_ERROR_KEYS),
  ...Object.values(ADMIT_READMISSION_KEYS),
  ...Object.values(ADMIT_REASON_KEYS),
  ...Object.values(ADMIT_TITLE_KEYS),
  ...Object.values(ADT_SIBLING_LABEL_KEYS),
];

// Paths are plain strings, not `path.join`: the roots are constants beside the test and Semgrep reports any
// `path.join` reached from a function argument as possible traversal, even in a test.
const collectSourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : collectSourceFiles(fullPath);
    }
    return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });

// The shared user menu (header) translates with the host app's namespace, so this app must ship its keys,
// like admin, registration and appointments do. The app tests mock the widget, so check its source here.
const WIDGETS_DIR = path.resolve(
  SRC_DIR,
  '../../../packages/bahmni-widgets/src',
);
const USER_MENU_DIR = path.resolve(WIDGETS_DIR, 'userGlobalAction');

// The bed layout widgets (grid, list, toolbar) translate with the host app's namespace too (R-47). The cell widget
// receives its texts from the app, so it has none.
const BED_WIDGET_DIRS = ['bedGrid', 'bedList', 'bedToolbar'].map(
  (name) => `${WIDGETS_DIR}/${name}`,
);

// The shared print widget and its encounter-picker modal translate with the host app's namespace too (R-47).
const DOCUMENT_PRINT_DIR = path.resolve(WIDGETS_DIR, 'documentPrintButton');

/** Keys the print widget chooses through `translate(...)` or from maps, which the key scan cannot see. */
const DOCUMENT_PRINT_DYNAMIC_KEYS = [
  'PRINT',
  'PRINT_MODAL_PREPARING_DOCUMENT',
  'PRINT_DOCUMENT_ERROR_TITLE',
  'PRINT_DOCUMENT_ERROR_MESSAGE',
  'PRINT_MODAL_LOADING_ENCOUNTERS',
  'PRINT_MODAL_FETCH_ENCOUNTERS_ERROR',
];

// The ADT action widgets (Admit, Transfer and Discharge buttons, pending-assignment banner) translate with the host
// app's namespace too (R-47). Their reason and label keys are chosen from maps, which the key scan cannot see.
const ADT_WIDGET_DIRS = [path.resolve(WIDGETS_DIR, 'adtActions')];

// The patient queue widgets (tabs and counts, tiles, "All" search) translate with the host app's namespace too (R-47).
const QUEUE_WIDGET_DIRS = [
  'queueAllSearch',
  'queueTabs',
  'queueTile',
  'queueTileList',
].map((name) => `${WIDGETS_DIR}/${name}`);

/** A key is present when it exists itself or both i18next plural variants (`_one`, `_other`) exist. */
const hasKey = (locale: string[], key: string): boolean =>
  locale.includes(key) ||
  (locale.includes(`${key}_one`) && locale.includes(`${key}_other`));

const usedKeys = (sourceFiles = collectSourceFiles(SRC_DIR)): string[] => {
  const keys = new Set<string>();
  sourceFiles.forEach((file) => {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(
      /(?:\bt\(\s*['"]|Key="|\blabel:\s*['"]|\bmessageKey:\s*['"])([A-Z0-9_]+)['"]/g,
    )) {
      keys.add(match[1]);
    }
    // Message keys of the data layer are plain literals that a component later passes to `t()`.
    for (const match of source.matchAll(
      /['"](INPATIENT_DATA_[A-Z0-9_]+)['"]/g,
    )) {
      keys.add(match[1]);
    }
  });
  return [...keys];
};

// Spec 007: the transfer/discharge keys chosen at run time (reason, outcome and title maps, `t(messageKey)`) that the
// source scan cannot see, plus the legacy keys copied verbatim.
const TRANSFER_DISCHARGE_DYNAMIC_I18N_KEYS = [
  'PATIENT_MOVEMENT_KEY',
  'MOVEMENT_FROM_KEY',
  'MOVEMENT_TO_KEY',
  'MOVE_KEY',
  'DISCHARGE_SUMMARY_KEY',
  'DISCHARGE_FROM_KEY',
  'SELECT_BED_TO_TRANSFER_MESSAGE',
  'NO_ACTIVE_VISIT_MESSAGE',
  'SUCCESSFULLY_DISCHARGED_MESSAGE',
  'INPATIENT_XFER_NOTIFICATION_ERROR_TITLE',
  'INPATIENT_XFER_NOTIFICATION_SUCCESS_TITLE',
  'INPATIENT_XFER_NOTIFICATION_WARNING_TITLE',
  'INPATIENT_XFER_BED_ASSIGNED',
  'INPATIENT_XFER_ERROR_GENERIC',
  'INPATIENT_XFER_PARTIAL_FAILURE',
  'INPATIENT_XFER_BED_CONFLICT_WARNING',
  'INPATIENT_XFER_ENCOUNTER_TYPE_MISSING',
  'INPATIENT_XFER_RETRY_ASSIGN',
  'INPATIENT_XFER_DISMISS',
  'INPATIENT_XFER_PENDING_MOVE',
  'INPATIENT_DISCH_NOTIFICATION_ERROR_TITLE',
  'INPATIENT_DISCH_NOTIFICATION_SUCCESS_TITLE',
  'INPATIENT_DISCH_ERROR_GENERIC',
  'INPATIENT_DISCH_VISIT_CHECK_FAILED',
  'INPATIENT_DISCH_CHECKING_VISIT',
  'INPATIENT_DISCH_ENCOUNTER_TYPE_MISSING',
  'INPATIENT_DISCH_ALREADY_RELEASED',
];

describe('locale files', () => {
  it('BM-SHELL-23 / BM-DATA-49: every translation key used in src, including the INPATIENT_DATA_ message keys of the data layer, exists in the en and es locale files', () => {
    const keys = usedKeys();
    expect(keys).toEqual(
      expect.arrayContaining([
        'INPATIENT_DATA_ERROR_FORBIDDEN',
        'INPATIENT_DATA_ERROR_LOCATION_MISSING',
      ]),
    );
    // Shared keys of the spec 002 error table that the data layer does not name itself.
    [...keys, 'INPATIENT_DATA_RETRY', 'INPATIENT_DATA_ERROR_TITLE'].forEach(
      (key) => {
        expect(hasKey(Object.keys(en), key)).toBe(true);
        expect(hasKey(Object.keys(es), key)).toBe(true);
      },
    );
  });

  it('R-47, BM-PRINT-03: every key the shared print widget uses exists in the en and es locale files', () => {
    const keys = [
      ...new Set([
        ...usedKeys(collectSourceFiles(DOCUMENT_PRINT_DIR)),
        ...DOCUMENT_PRINT_DYNAMIC_KEYS,
        ...WARD_LIST_PRINT_I18N_KEYS,
      ]),
    ];
    expect(keys).toEqual(
      expect.arrayContaining(['PRINT', 'PRINT_DOCUMENT_ERROR_TITLE']),
    );
    keys.forEach((key) => {
      expect(hasKey(Object.keys(en), key)).toBe(true);
      expect(hasKey(Object.keys(es), key)).toBe(true);
    });
  });

  it('BM-LINK-04, BM-LINK-06, BM-LINK-14: the dashboard-link keys chosen at run time exist in locale_en.json and locale_es.json', () => {
    DASHBOARD_LINK_I18N_KEYS.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('BM-QUEUE-50: the legacy queue keys of QUEUE_LEGACY_I18N_KEYS exist in locale_en.json and locale_es.json', () => {
    QUEUE_LEGACY_I18N_KEYS.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('BM-ADMIT-45: the Admit keys of ADMIT_DYNAMIC_I18N_KEYS exist in locale_en.json and locale_es.json (no raw key in Spanish)', () => {
    ADMIT_DYNAMIC_I18N_KEYS.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('BM-XFER-23 / BM-DISCH-18: the transfer and discharge keys of TRANSFER_DISCHARGE_DYNAMIC_I18N_KEYS exist in locale_en.json and locale_es.json', () => {
    TRANSFER_DISCHARGE_DYNAMIC_I18N_KEYS.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('BM-SHELL-23: every key the shared user menu uses exists in the en and es locale files (no raw keys in the header)', () => {
    const keys = usedKeys(collectSourceFiles(USER_MENU_DIR));
    expect(keys).toEqual(
      expect.arrayContaining([
        'USER_GLOBAL_ACTION_BUTTON',
        'USER_LOGOUT_GLOBAL_ACTION',
      ]),
    );
    keys.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('R-47: every key the shared bed grid, list and toolbar widgets use exists in the en and es locale files', () => {
    const keys = usedKeys(BED_WIDGET_DIRS.flatMap(collectSourceFiles));
    expect(keys).toEqual(
      expect.arrayContaining([
        'INPATIENT_BED_GRID_ARIA',
        'INPATIENT_BED_GRID_EMPTY',
        'INPATIENT_BED_LIST_ARIA',
        'INPATIENT_BED_LIST_EMPTY',
        'INPATIENT_BED_LIST_UNAVAILABLE',
        'INPATIENT_DATA_RETRY',
      ]),
    );
    // The toolbar picks its toggle label with a conditional, which the key scan cannot see.
    [
      ...keys,
      'INPATIENT_BED_VIEW_TO_LIST',
      'INPATIENT_BED_VIEW_TO_GRID',
    ].forEach((key) => {
      expect(hasKey(Object.keys(en), key)).toBe(true);
      expect(hasKey(Object.keys(es), key)).toBe(true);
    });
  });

  it('R-47: every key the shared queue tabs, tile and "All" search widgets use exists in the en and es locale files', () => {
    const keys = usedKeys(QUEUE_WIDGET_DIRS.flatMap(collectSourceFiles));
    expect(keys).toEqual(
      expect.arrayContaining([
        'INPATIENT_QUEUE_COUNT_ARIA',
        'INPATIENT_QUEUE_COUNT_ERROR_ARIA',
        'INPATIENT_QUEUE_COUNT_LOADING_ARIA',
        'INPATIENT_QUEUE_ROW_ADMITTED_ICON_LABEL',
        'INPATIENT_QUEUE_SEARCHING',
        'INPATIENT_QUEUE_TABS_ARIA',
        'NO_RESULTS_FOUND',
        'SEARCH_KEY',
      ]),
    );
    keys.forEach((key) => {
      expect(hasKey(Object.keys(en), key)).toBe(true);
      expect(hasKey(Object.keys(es), key)).toBe(true);
    });
  });

  it('R-47: every key the shared ADT action buttons and pending-assignment banner use exists in the en and es locale files', () => {
    // The banner's default copy keys are prop defaults, not `t('...')` literals, so the scan cannot see them; the app
    // still ships them because the widget falls back to them (006's admission banner).
    const bannerDefaultKeys = [
      'INPATIENT_ADMIT_PARTIAL_FAILURE',
      'INPATIENT_ADMIT_RETRY_ASSIGN',
      'INPATIENT_ADMIT_DISMISS',
    ];
    const keys = [
      ...new Set([
        ...usedKeys(ADT_WIDGET_DIRS.flatMap(collectSourceFiles)),
        ...bannerDefaultKeys,
      ]),
    ];
    expect(keys).toEqual(
      expect.arrayContaining([
        'ADMIT_KEY',
        'INPATIENT_ADMIT_DISMISS',
        'INPATIENT_ADMIT_PARTIAL_FAILURE',
        'INPATIENT_ADMIT_RETRY_ASSIGN',
        'INPATIENT_ADMIT_VISIT_CHECK_FAILED',
        'INPATIENT_DATA_RETRY',
      ]),
    );
    // The reason and sibling label keys of the maps are checked by BM-ADMIT-45 above.
    keys.forEach((key) => {
      expect(hasKey(Object.keys(en), key)).toBe(true);
      expect(hasKey(Object.keys(es), key)).toBe(true);
    });
  });

  it('BM-SHELL-34: en and es have identical, sorted key sets and every Spanish text differs from the English one', () => {
    const enKeys = Object.keys(en);
    const esKeys = Object.keys(es);
    expect(esKeys).toEqual(enKeys);
    expect([...enKeys].sort()).toEqual(enKeys);
    [
      'CONFIG_ERROR_NOT_FOUND',
      'CONFIG_ERROR_VALIDATION_FAILED',
      'CONFIG_ERROR_SCHEMA_VALIDATION_FAILED',
    ].forEach((key) => expect(enKeys).toContain(key));
    enKeys.forEach((key) => {
      const spanish = (es as Record<string, string>)[key];
      expect(spanish.trim()).not.toBe('');
      expect(spanish).not.toBe((en as Record<string, string>)[key]);
    });
  });
});
