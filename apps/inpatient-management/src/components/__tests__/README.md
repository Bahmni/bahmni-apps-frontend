# Cross-component accessibility tests

Every component folder keeps its own tests in `<Component>/__tests__/` (rule R-12). The three suites in this folder are the exception, because each one tests a flow that spans more than one component folder, so no single folder owns it:

| File | Flow it covers | Component folders involved |
|---|---|---|
| `bedTags.a11y.test.tsx` | Bed tags: the Edit control and the Bed Tagging dialog, rendered through the bed page | `EditBedTags`, `BedTagsDialog`, `BedDetailsPanel` |
| `dialogs.a11y.test.tsx` | Admit: the ADT row, the Admit Summary, the Visit change dialog and the pending-assignment banner | `AdtActions`, `AdmitSummaryDialog`, `VisitChangeDialog` |
| `transferDischarge.a11y.test.tsx` | Transfer and Discharge dialogs with the shared ADT buttons and banner | `TransferDialog`, `DischargeDialog` |

Rule of thumb: a test that renders one component folder is colocated in that folder's `__tests__/`; a test that needs more than one component folder (an axe run over a whole flow) lives here.

These are not the only accessibility checks: each component folder's own tests also assert roles, names and focus, and `pages/__tests__/BedManagementPage.a11y.test.tsx` runs axe on the page states. Do not duplicate these suites inside the component folders.
