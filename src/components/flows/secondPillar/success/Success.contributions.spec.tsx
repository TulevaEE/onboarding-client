import React from 'react';
import { setupServer } from 'msw/node';
import { screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../../test/utils';
import { initializeConfiguration } from '../../../config/config';
import {
  nudgeBackend,
  rejoinPermissionBackend,
  userBackend,
  useTestBackendsExcept,
} from '../../../../test/backend';
import LoggedInApp from '../../../LoggedInApp';
import { selectFutureContributionsFund } from '../../../exchange/actions';
import { SecondPillarContributions } from '../../../common/apiModels';

describe('2nd pillar success screen after choosing a fund for contributions', () => {
  const server = setupServer();

  function renderSuccessScreen() {
    const history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);
    store.dispatch(selectFutureContributionsFund('EE3600109435'));
    renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
    history.push('/2nd-pillar-flow/success');
  }

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  beforeEach(() => {
    initializeConfiguration();
    useTestBackendsExcept(server, ['nudge']);
    nudgeBackend(server);
  });

  const stoppedContributions = (rejoinPossibleFrom: string): SecondPillarContributions => ({
    contributing: false,
    restartDate: null,
    rejoinPossibleFrom,
  });

  const main = () => within(screen.getByRole('main'));

  test('tells a contributing saver that their contributions go to the chosen fund from the next payment', async () => {
    renderSuccessScreen();

    expect(
      await main().findByText(/^Your future contributions will be directed to your selected/),
    ).toBeInTheDocument();
    expect(main().queryByText(/not paying II\spillar contributions/)).not.toBeInTheDocument();
  });

  test('tells a saver waiting out the five years that contributions go to the chosen fund once they start again, and the day they may rejoin', async () => {
    userBackend(server, { secondPillarContributions: stoppedContributions('2099-04-01') });
    rejoinPermissionBackend(server, { permitted: false });
    renderSuccessScreen();

    expect(
      await main().findByText(
        /^You are not paying II pillar contributions at the moment\. When they start again, they will go to your selected pension fund\. You can rejoin from April 1, 2099\./,
      ),
    ).toBeInTheDocument();
    expect(main().queryByText(/next payment/)).not.toBeInTheDocument();
  });

  test('tells a saver who can never rejoin after a payout that contributions go to the chosen fund once they start again, with no rejoin day', async () => {
    userBackend(server, { secondPillarContributions: stoppedContributions('2099-04-01') });
    rejoinPermissionBackend(server, {
      permitted: false,
      decision: 'CONTRIBUTIONS_CANNOT_RESTART',
    });
    renderSuccessScreen();

    expect(
      await main().findByText(
        /^You are not paying II pillar contributions at the moment\. When they start again, they will go to your selected pension fund\./,
      ),
    ).not.toHaveTextContent(/rejoin/);
  });
});
