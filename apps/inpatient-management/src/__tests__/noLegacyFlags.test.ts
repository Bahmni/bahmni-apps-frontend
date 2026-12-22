import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve(__dirname, '..');
const CONFIG_PROVIDER_DIR = path.join('providers', 'inpatientConfig');

const collectSourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : collectSourceFiles(fullPath);
    }
    return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });

const sources = collectSourceFiles(SRC_DIR).map((file) => ({
  file: path.relative(SRC_DIR, file),
  text: fs.readFileSync(file, 'utf8'),
}));

const filesMatching = (pattern: RegExp, skipConfigProvider = false) =>
  sources
    .filter(
      ({ file }) =>
        !(skipConfigProvider && file.startsWith(CONFIG_PROVIDER_DIR)),
    )
    .filter(({ text }) => pattern.test(text))
    .map(({ file }) => file);

describe('Legacy flags and the unshipped print path are not built (spec 009)', () => {
  it('BM-LINK-31, FR-LINK-018: the synthetic isBedManagementEnabled flag is computed nowhere', () => {
    expect(filesMatching(/isBedManagementEnabled/)).toEqual([]);
  });

  it('BM-LINK-39, FR-LINK-012: the care-view host contract (hostData, hostApi, the quick-logout combo) is not implemented', () => {
    expect(
      filesMatching(/\bhostData\b|\bhostApi\b|quickLogoutComboKey/),
    ).toEqual([]);
  });

  it('FR-LINK-013, DEF-LINK-06, DEF-LINK-15: the three on*ForwardTo values are declared in the config provider only, never read', () => {
    expect(
      filesMatching(
        /onAdmissionForwardTo|onTransferForwardTo|onDischargeForwardTo/,
        true,
      ),
    ).toEqual([]);
  });

  it('BM-PRINT-15, FR-PRINT-008: the AngularJS print template key is declared in the config provider only and never fetched', () => {
    expect(filesMatching(/wardListPrintViewTemplateUrl/, true)).toEqual([]);
  });

  it('FR-PRINT-009: no print mechanism is built while the print decision is D', () => {
    expect(
      filesMatching(
        /DocumentPrintButton|WARD_LIST_V1|printWardListAction|isEmptyRow|INPATIENT_PRINT_/,
      ),
    ).toEqual([]);
  });
});
