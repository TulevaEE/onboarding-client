import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { QueryClient } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import { initializeConfiguration } from '../../config/config';
import {
  applicationsBackend,
  mandateDeadlinesBackend,
  rejoinPermissionBackend,
  userBackend,
  useTestBackends,
} from '../../../test/backend';
import { mandateDeadlinesResponse } from '../../../test/backend-responses';
import LoggedInApp from '../../LoggedInApp';
import { Application } from '../../common/apiModels';
import { PaymentRate } from './types';

describe('When a saver who pays no II pillar contributions opens the payment rate page', () => {
  const server = setupServer();

  function openPaymentRatePage(
    currentRate: PaymentRate,
    pendingRate: PaymentRate | null = null,
    queryClient = new QueryClient(),
  ) {
    userBackend(server, {
      secondPillarPaymentRates: { current: currentRate, pending: pendingRate },
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: '2099-04-01',
      },
    });
    const history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);
    renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store, queryClient);
    history.push('/2nd-pillar-payment-rate');
  }

  const pendingRejoinRestartingOn = (fulfillmentDate: string): Application => ({
    id: 9003,
    status: 'PENDING',
    creationTime: '2026-11-20T10:00:00Z',
    type: 'REJOIN',
    details: { cancellationDeadline: '2026-11-30T21:59:59.999999999Z', fulfillmentDate },
  });

  const paymentRateChange = (
    paymentRate: PaymentRate,
    fulfillmentDate: string,
    status: Application['status'],
  ): Application => ({
    id: 9004,
    status,
    creationTime: '2026-10-20T10:00:00Z',
    type: 'PAYMENT_RATE',
    details: {
      paymentRate,
      cancellationDeadline: '2026-11-30T21:59:59.999999999Z',
      fulfillmentDate,
    },
  });

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  beforeEach(() => {
    initializeConfiguration();
    useTestBackends(server);
    mandateDeadlinesBackend(server, {
      ...mandateDeadlinesResponse,
      paymentRateFulfillmentDate: '2028-01-01',
    });
    rejoinPermissionBackend(server, { permitted: false });
  });

  const contributionTimeline = async () =>
    within(await screen.findByRole('list', { name: 'Contribution timeline' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent?.replace(/\s+/g, ' ').trim());

  const waitingIntro =
    /^You are not paying II\spillar contributions at the moment\. Your choice will apply once they start again\.$/;

  test('says the choice applies once contributions start again instead of promising a bigger tax benefit', async () => {
    openPaymentRatePage(2);

    expect(
      await screen.findByRole('heading', { name: /^Change your II\spillar contribution rate$/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText('Increase your II pillar tax benefits')).not.toBeInTheDocument();
  });

  test('names no date for the choice while nobody knows when contributions restart', async () => {
    openPaymentRatePage(2);

    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText(/January 1, 2028/)).not.toBeInTheDocument();
  });

  test('does not say they contribute 6% now when 6% is the rate on file', async () => {
    openPaymentRatePage(6);

    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText(/is currently 6%/)).not.toBeInTheDocument();
  });

  test('lays out contributions restarting at the current rate and the choice applying later, when the pending rejoin restarts them first', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2027-05-01')]);
    openPaymentRatePage(2);

    expect(
      await screen.findByText(/^You are not paying II\spillar contributions at the moment\.$/),
    ).toBeInTheDocument();
    expect(await contributionTimeline()).toEqual([
      'Contributions start again at 2% of gross salary May 1, 2027',
      'Your chosen contribution applies January 1, 2028',
    ]);
  });

  test('restarts contributions at the rate on record when a pending change would only take effect together with the new choice', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [
      pendingRejoinRestartingOn('2027-05-01'),
      paymentRateChange(4, '2028-01-01', 'PENDING'),
    ]);
    openPaymentRatePage(2, 4);

    expect(
      await screen.findByText(/^You are not paying II\spillar contributions at the moment\.$/),
    ).toBeInTheDocument();
    expect(await contributionTimeline()).toEqual([
      'Contributions start again at 2% of gross salary May 1, 2027',
      'Your chosen contribution applies January 1, 2028',
    ]);
  });

  test('restarts contributions at a pending rate that takes effect before them', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [
      pendingRejoinRestartingOn('2027-05-01'),
      paymentRateChange(4, '2027-01-01', 'COMPLETE'),
    ]);
    openPaymentRatePage(2, 4);

    expect(
      await screen.findByText(/^You are not paying II\spillar contributions at the moment\.$/),
    ).toBeInTheDocument();
    expect(await contributionTimeline()).toEqual([
      'Contributions start again at 4% of gross salary May 1, 2027',
      'Your chosen contribution applies January 1, 2028',
    ]);
  });

  test('lays out the restart without a rate when the rate paid on that day cannot be told', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2027-05-01')]);
    openPaymentRatePage(2, 4);

    expect(await contributionTimeline()).toEqual([
      'Contributions start again May 1, 2027',
      'Your chosen contribution applies January 1, 2028',
    ]);
  });

  test('stops asking for their applications when they cannot be loaded, instead of asking again on every render', async () => {
    let applicationRequests = 0;
    server.use(
      rest.get('http://localhost/v1/applications', (req, res, ctx) => {
        applicationRequests += 1;
        return res(ctx.status(500), ctx.json({}));
      }),
    );
    openPaymentRatePage(2, 4, new QueryClient({ defaultOptions: { queries: { retry: false } } }));

    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    await new Promise((resolve) => {
      setTimeout(resolve, 2500);
    });
    expect(applicationRequests).toBeLessThanOrEqual(3);
    expect(screen.getByText(waitingIntro)).toBeInTheDocument();
  });

  test('says the choice applies from the first contribution, when the pending rejoin restarts them after the new rate is on file', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2028-05-01')]);
    openPaymentRatePage(2);

    expect(
      await screen.findByText(
        /^From May 1, 2028, you will pay II\spillar contributions again, and your choice applies straight away\.$/,
      ),
    ).toBeInTheDocument();
  });

  test('says the choice applies straight away when the restart and the new rate fall on the same day', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2028-01-01')]);
    openPaymentRatePage(2);

    expect(
      await screen.findByText(/^From January 1, 2028, you will pay II\spillar contributions again/),
    ).toBeInTheDocument();
  });

  test('offers no contribution to change after a retirement-age payout, only the way back to the account', async () => {
    rejoinPermissionBackend(server, { permitted: false, decision: 'CONTRIBUTIONS_CANNOT_RESTART' });
    openPaymentRatePage(2);

    expect(
      await screen.findByText(
        /^After a retirement-age payout, you no longer pay II\spillar contributions, so there is no contribution to change\.$/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to account page' })).toHaveAttribute(
      'href',
      '/account',
    );
  });
});
