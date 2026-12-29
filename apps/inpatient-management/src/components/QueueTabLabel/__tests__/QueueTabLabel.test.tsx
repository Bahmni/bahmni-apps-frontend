import { getSqlSearchRows } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { settleQueries } from '../../../__tests__/settle';
import { InpatientDataError } from '../../../domain/errors';
import type { QueueDefinition } from '../../../types/queue';
import { QueueTabLabel } from '../QueueTabLabel';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: () => ({ uuid: 'L1', name: 'Ward' }),
  getSqlSearchRows: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: () => ({ practitioner: { uuid: 'PR1' } }),
}));

const mockGetQueueRows = getSqlSearchRows as jest.Mock;

const lookup: QueueDefinition = {
  id: 'bahmni.adt.patients.search.patientsAdmitted',
  translationKey: 'MODULE_LABEL_ADMITTED_KEY',
  searchHandler: 'emrapi.sqlSearch.admittedPatients',
};

const rows = (...names: string[]) =>
  names.map((name, index) => ({
    uuid: `P${index}`,
    name,
    identifier: `ID${index}`,
    activeVisitUuid: null,
    hasBeenAdmitted: true,
  }));

const renderLabel = (definition: QueueDefinition, filterText?: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = render(
    <QueueTabLabel definition={definition} filterText={filterText} />,
    { wrapper },
  );
  return {
    client,
    rerenderWith: (text?: string) =>
      view.rerender(
        <QueueTabLabel definition={definition} filterText={text} />,
      ),
  };
};

afterEach(() => {
  mockGetQueueRows.mockReset();
});

describe('QueueTabLabel', () => {
  it('BM-QUEUE-21: while the request is in flight the count is (...) with a loading text alternative', async () => {
    mockGetQueueRows.mockReturnValue(new Promise(() => undefined));
    const { client } = renderLabel(lookup);

    expect(await screen.findByText('(...)')).toBeInTheDocument();
    expect(screen.getByText('Loading count')).toBeInTheDocument();
    expect(screen.getByText('Admitted')).toBeInTheDocument();
    await settleQueries(client, 1);
  });

  it.each([
    [['A One'], '(1)', '1 patient'],
    [[], '(0)', '0 patients'],
  ])(
    'BM-QUEUE-21, BM-QUEUE-19: rows %j give the count %s with the text alternative "%s"',
    async (names, count, ariaText) => {
      mockGetQueueRows.mockResolvedValue(rows(...names));
      const { client } = renderLabel(lookup);

      expect(await screen.findByText(count)).toBeInTheDocument();
      expect(screen.getByText(ariaText)).toBeInTheDocument();
      await settleQueries(client);
    },
  );

  it('BM-QUEUE-15: a failed request shows (!) with an error text alternative, never (...)', async () => {
    mockGetQueueRows.mockRejectedValue(new InpatientDataError('server'));
    const { client } = renderLabel(lookup);

    expect(await screen.findByText('(!)')).toBeInTheDocument();
    expect(screen.getByText('Count unavailable')).toBeInTheDocument();
    expect(screen.queryByText('(...)')).not.toBeInTheDocument();
    await settleQueries(client);
  });

  it('BM-QUEUE-28: a filter text shows the number of matching rows and clearing it shows the full count again', async () => {
    mockGetQueueRows.mockResolvedValue(rows('Spike One', 'Other', 'Spike Two'));
    const { client, rerenderWith } = renderLabel(lookup);
    expect(await screen.findByText('(3)')).toBeInTheDocument();

    rerenderWith('spike');
    expect(screen.getByText('(2)')).toBeInTheDocument();
    expect(screen.getByText('2 patients')).toBeInTheDocument();

    rerenderWith('');
    expect(screen.getByText('(3)')).toBeInTheDocument();
    await settleQueries(client);
  });

  it('BM-QUEUE-43: a definition without a search handler shows the label only and makes no request', () => {
    renderLabel({
      id: 'bahmni.adt.patients.search.allPatients',
      translationKey: 'MODULE_LABEL_ALL_KEY',
    });

    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
    expect(mockGetQueueRows).not.toHaveBeenCalled();
  });
});
