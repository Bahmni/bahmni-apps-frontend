import { useTranslation } from '@bahmni/services';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import type {
  RadiologyInvestigationViewModel,
  RadiologyOrderAction,
} from '../../models';
import { handleRadiologyAction } from '../actionHandlers';
import Actions from '../Actions';

jest.mock('@bahmni/services', () => ({ useTranslation: jest.fn() }));
jest.mock('../actionHandlers', () => ({ handleRadiologyAction: jest.fn() }));

const investigation = { id: 'order-1' } as RadiologyInvestigationViewModel;
const cancelAction: RadiologyOrderAction = {
  label: 'CANCEL_ACTION_LABEL',
  type: 'cancel',
  encounterType: 'Consultation',
};

const renderActions = (actions: RadiologyOrderAction[]) =>
  render(
    <Actions
      actions={actions}
      investigation={investigation}
      patientUUID="patient-1"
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

    expect(handleRadiologyAction).toHaveBeenCalledWith(
      cancelAction,
      investigation,
      { patientUUID: 'patient-1', categoryName: 'Radiology order' },
    );
  });
});
