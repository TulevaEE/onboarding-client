import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { QueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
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

  const waitingIntro =
    /^You are not paying II\spillar contributions at the moment\. The contribution you choose will apply once they start again\. You can change your contribution every year until the end of November\.$/;

  test('says the chosen contribution applies once contributions start again instead of promising a bigger tax benefit', async () => {
    openPaymentRatePage(2);

    expect(
      await screen.findByRole('heading', { name: /^Change your II\spillar contribution rate$/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText('Increase your II pillar tax benefits')).not.toBeInTheDocument();
  });

  test('names no date for the chosen contribution while nobody knows when contributions restart', async () => {
    openPaymentRatePage(2);

    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText(/January 1, 2028/)).not.toBeInTheDocument();
  });

  test('does not say they contribute 6% now when 6% is the rate on file', async () => {
    openPaymentRatePage(6);

    expect(await screen.findByText(waitingIntro)).toBeInTheDocument();
    expect(screen.queryByText(/is currently 6%/)).not.toBeInTheDocument();
  });

  test('names the restart at the rate on file and the day the chosen contribution applies, without a timeline beside the choices, when the pending rejoin restarts them first', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2027-05-01')]);
    openPaymentRatePage(4);

    expect(
      await screen.findByText(
        /^You are not paying II\spillar contributions at the moment\. They start again on May\s1,\s2027, at 4% of your gross salary at first\. The contribution you choose applies from January\s1,\s2028\. You can change your contribution every year until the end of November\.$/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Contribution timeline' })).not.toBeInTheDocument();
  });

  test('names the restart without a rate when the rate paid on that day cannot be told', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2027-05-01')]);
    openPaymentRatePage(2, 4);

    expect(
      await screen.findByText(
        /^You are not paying II\spillar contributions at the moment\. They start again on May\s1,\s2027\. The contribution you choose applies from January\s1,\s2028\. You can change your contribution every year until the end of November\.$/,
      ),
    ).toBeInTheDocument();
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

  test('says contributions restart at the chosen rate, when the pending rejoin restarts them after the new rate is on file', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2028-05-01')]);
    openPaymentRatePage(2);

    expect(
      await screen.findByText(
        /^From May 1, 2028, you will pay II\spillar contributions again at the rate you choose\. You can change your contribution every year until the end of November\.$/,
      ),
    ).toBeInTheDocument();
  });

  test('says contributions restart at the chosen rate when the restart and the new rate fall on the same day', async () => {
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [pendingRejoinRestartingOn('2028-01-01')]);
    openPaymentRatePage(2);

    expect(
      await screen.findByText(
        /^From January 1, 2028, you will pay II\spillar contributions again at the rate you choose\. You can change your contribution every year until the end of November\.$/,
      ),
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
