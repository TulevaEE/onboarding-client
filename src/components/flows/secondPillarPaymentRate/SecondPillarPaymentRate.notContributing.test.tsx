import { setupServer } from 'msw/node';
import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import { initializeConfiguration } from '../../config/config';
import { rejoinPermissionBackend, userBackend, useTestBackends } from '../../../test/backend';
import LoggedInApp from '../../LoggedInApp';
import { PaymentRate } from './types';

describe('When a saver who pays no II pillar contributions opens the payment rate page', () => {
  const server = setupServer();

  function openPaymentRatePage(currentRate: PaymentRate) {
    userBackend(server, {
      secondPillarPaymentRates: { current: currentRate, pending: null },
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: '2099-04-01',
      },
    });
    rejoinPermissionBackend(server, { permitted: false });
    const history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);
    renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
    history.push('/2nd-pillar-payment-rate');
  }

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  beforeEach(() => {
    initializeConfiguration();
    useTestBackends(server);
  });

  const notContributingIntro =
    'You are not paying II pillar contributions at the moment. When they start again, your choice applies from January 1, 2025.';

  test('says the choice applies once contributions start again instead of promising a bigger tax benefit', async () => {
    openPaymentRatePage(2);

    expect(
      await screen.findByRole('heading', { name: /^Change your II\spillar contribution rate$/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText(notContributingIntro)).toBeInTheDocument();
    expect(screen.queryByText('Increase your II pillar tax benefits')).not.toBeInTheDocument();
  });

  test('does not say they contribute 6% now when 6% is the rate on file', async () => {
    openPaymentRatePage(6);

    expect(await screen.findByText(notContributingIntro)).toBeInTheDocument();
    expect(screen.queryByText(/is currently 6%/)).not.toBeInTheDocument();
  });
});
