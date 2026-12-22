import { useTranslation } from '@bahmni/services';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ServiceRequest } from 'fhir/r4';
import { handleOrderAction } from '../actionHandlers';
import Actions from '../Actions';
import type { OrderAction } from '../models';

jest.mock('@bahmni/services', () => ({ useTranslation: jest.fn() }));
jest.mock('../actionHandlers', () => ({ handleOrderAction: jest.fn() }));

const serviceRequest = {
  resourceType: 'ServiceRequest',
  id: 'order-1',
} as ServiceRequest;
const cancelAction: OrderAction = {
  label: 'CANCEL_ACTION_LABEL',
  type: 'cancel',
  encounterType: 'Consultation',
};

const renderActions = (actions: OrderAction[]) =>
  render(
    <Actions
      actions={actions}
      orderId="order-1"
      serviceRequest={serviceRequest}
      categoryName="Radiology order"
    />,
  );

describe('Actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTranslation as jest.Mock).mockReturnValue({ t: (key: string) => key });
  });

  it('renders nothing when there are no actions', () => {
    renderActions([]);
    expect(
      screen.queryByTestId('order-1-actions-menu'),
    ).not.toBeInTheDocument();
  });

  it('renders a menu item with the translated action label', async () => {
    renderActions([cancelAction]);

    await userEvent.click(screen.getByTestId('order-1-actions-menu'));
    expect(await screen.findByText('CANCEL_ACTION_LABEL')).toBeInTheDocument();
  });

  it('runs the action handler when an item is chosen', async () => {
    renderActions([cancelAction]);

    await userEvent.click(screen.getByTestId('order-1-actions-menu'));
    await userEvent.click(await screen.findByTestId('order-1-action-cancel'));

    expect(handleOrderAction).toHaveBeenCalledWith(
      cancelAction,
      serviceRequest,
      'Radiology order',
    );
  });
});
