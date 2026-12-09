import React from 'react';
import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { QueryClient } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import { initializeConfiguration } from '../../config/config';
import {
  applicationsBackend,
  nudgeBackend,
  rejoinPermissionBackend,
  userBackend,
  useTestBackendsExcept,
} from '../../../test/backend';
import LoggedInApp from '../../LoggedInApp';
import { Application } from '../../common/apiModels';
import { PaymentRate } from './types';

describe('Second pillar payment rate success screen', () => {
  const server = setupServer();
  let history: History;

  function initializeComponent(queryClient = new QueryClient()) {
    history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);
    renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store, queryClient);
  }

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  beforeEach(() => {
    initializeConfiguration();
    useTestBackendsExcept(server, ['nudge']);
  });

  const main = () => within(screen.getByRole('main'));

  const paragraphReading = (text: string) => (_: string, element: Element | null) =>
    element?.tagName === 'P' && element.textContent?.replace(/\s+/g, ' ').trim() === text;

  const showSuccessAfterChoosing6Percent = () => {
    nudgeBackend(server);
    initializeComponent();
    history.push('/2nd-pillar-payment-rate-success', { paymentRate: 6, isDecreased: false });
  };

  const stoppedContributions = (
    secondPillarPaymentRates: { current: PaymentRate; pending: PaymentRate | null } = {
      current: 2,
      pending: null,
    },
  ) =>
    userBackend(server, {
      secondPillarPaymentRates,
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: '2099-04-01',
      },
    });

  const summaryRows = async () =>
    within(await main().findByRole('list', { name: 'Summary' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent?.replace(/\s+/g, ' ').trim());

  const paymentRateChange = (
    paymentRate: PaymentRate,
    fulfillmentDate: string,
    status: Application['status'],
  ): Application => ({
    id: 9004,
    status,
    creationTime: '2024-03-10T10:00:00Z',
    type: 'PAYMENT_RATE',
    details: {
      paymentRate,
      cancellationDeadline: '2024-11-30T21:59:59.999999999Z',
      fulfillmentDate,
    },
  });

  const pendingRejoinRestartingOn = (fulfillmentDate: string): Application => ({
    id: 9003,
    status: 'PENDING',
    creationTime: '2024-03-20T10:00:00Z',
    type: 'REJOIN',
    details: { cancellationDeadline: '2024-03-31T20:59:59.999999999Z', fulfillmentDate },
  });

  test('tells a contributing saver the rate they contribute from the day it takes effect', async () => {
    showSuccessAfterChoosing6Percent();

    expect(
      await main().findByText(
        paragraphReading(
          'From January 1, 2025, you will contribute 6% of your gross salary to the II pillar. The change takes effect automatically.',
        ),
      ),
    ).toBeInTheDocument();
  });

  test('tells a saver waiting out the five years the rate they will pay once contributions start again, and the day they may rejoin', async () => {
    stoppedContributions();
    rejoinPermissionBackend(server, { permitted: false });
    showSuccessAfterChoosing6Percent();

    expect(
      await main().findByText(
        paragraphReading(
          'You are not paying II pillar contributions at the moment. When they start again, you will pay 6% of your gross salary. You can rejoin from April 1, 2099.',
        ),
      ),
    ).toBeInTheDocument();
    expect(main().getByRole('heading', { name: 'Application finished' })).toBeInTheDocument();
    expect(
      main().queryByRole('heading', { name: /^You increased your II\spillar contribution$/ }),
    ).not.toBeInTheDocument();
  });

  test('puts the day a waiting saver may rejoin on a line of its own', async () => {
    stoppedContributions();
    rejoinPermissionBackend(server, { permitted: false });
    showSuccessAfterChoosing6Percent();

    expect(await main().findByText('You can rejoin from April 1, 2099.')).toHaveClass('d-block');
  });

  test('names one rate from the restart when the rate chosen is the one paid from then anyway', async () => {
    stoppedContributions({ current: 6, pending: null });
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2024-09-01')]);
    showSuccessAfterChoosing6Percent();

    expect(
      await main().findByText(
        paragraphReading(
          'From September 1, 2024, you will pay 6% of your gross salary into the II pillar. The change takes effect automatically.',
        ),
      ),
    ).toBeInTheDocument();
  });

  test('tells a waiting leaver their new rate even when the deadlines cannot be loaded', async () => {
    stoppedContributions();
    rejoinPermissionBackend(server, { permitted: false });
    server.use(
      rest.get('http://localhost/v1/mandate-deadlines', (req, res, ctx) =>
        res(ctx.status(500), ctx.json({})),
      ),
    );
    nudgeBackend(server);
    initializeComponent(new QueryClient({ defaultOptions: { queries: { retry: false } } }));
    history.push('/2nd-pillar-payment-rate-success', { paymentRate: 6, isDecreased: false });

    expect(
      await main().findByText(
        paragraphReading(
          'You are not paying II pillar contributions at the moment. When they start again, you will pay 6% of your gross salary. You can rejoin from April 1, 2099.',
        ),
      ),
    ).toBeInTheDocument();
  });

  test('lists the current rate from the restart and the new one from January, and says the change needs nothing more from them, when the pending rejoin restarts contributions first', async () => {
    stoppedContributions();
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2024-09-01')]);
    showSuccessAfterChoosing6Percent();

    expect(await summaryRows()).toEqual([
      'Contributions start September 1, 2024',
      'Your contribution 2% of gross salary',
      'From January 1, 2025 6% of gross salary',
    ]);
    expect(main().getByText('The change takes effect automatically.')).toBeInTheDocument();
    expect(main().queryByRole('list', { name: 'Contribution timeline' })).not.toBeInTheDocument();
  });

  test('restarts contributions at the rate on record when a pending change would only take effect together with the new choice', async () => {
    stoppedContributions({ current: 2, pending: 4 });
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [
      pendingRejoinRestartingOn('2024-09-01'),
      paymentRateChange(4, '2025-01-01', 'PENDING'),
    ]);
    showSuccessAfterChoosing6Percent();

    expect(await summaryRows()).toEqual([
      'Contributions start September 1, 2024',
      'Your contribution 2% of gross salary',
      'From January 1, 2025 6% of gross salary',
    ]);
  });

  test('restarts contributions at a pending rate that takes effect before them', async () => {
    stoppedContributions({ current: 2, pending: 4 });
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [
      pendingRejoinRestartingOn('2024-09-01'),
      paymentRateChange(4, '2024-01-01', 'COMPLETE'),
    ]);
    showSuccessAfterChoosing6Percent();

    expect(await summaryRows()).toEqual([
      'Contributions start September 1, 2024',
      'Your contribution 4% of gross salary',
      'From January 1, 2025 6% of gross salary',
    ]);
  });

  test('lists the restart without a rate when the rate paid on that day cannot be told', async () => {
    stoppedContributions({ current: 2, pending: 4 });
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2024-09-01')]);
    showSuccessAfterChoosing6Percent();

    expect(await summaryRows()).toEqual([
      'Contributions start September 1, 2024',
      'From January 1, 2025 6% of gross salary',
    ]);
  });

  test('tells a saver whose pending rejoin restarts contributions after the new rate is on file that they pay the new rate from the restart', async () => {
    stoppedContributions();
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2025-05-01')]);
    showSuccessAfterChoosing6Percent();

    expect(
      await main().findByText(
        paragraphReading(
          'From May 1, 2025, you will pay 6% of your gross salary into the II pillar. The change takes effect automatically.',
        ),
      ),
    ).toBeInTheDocument();
  });

  test('keeps a single primary button when a nudge is shown', async () => {
    nudgeBackend(server, { key: 'THIRD_PILLAR_START', tag: 'nudge_third_pillar' });
    initializeComponent();
    history.push('/2nd-pillar-payment-rate-success');

    expect(await main().findByRole('link', { name: 'Calculate your tax benefit' })).toHaveClass(
      'btn-primary',
    );
    expect(main().getByRole('link', { name: 'My Account' })).toHaveClass('btn-outline-primary');
    expect(main().getByRole('link', { name: 'My Account' })).not.toHaveClass('btn-primary');
  });
});
