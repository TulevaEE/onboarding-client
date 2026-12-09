import React from 'react';
import { setupServer } from 'msw/node';
import { screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../../test/utils';
import { initializeConfiguration } from '../../../config/config';
import {
  applicationsBackend,
  nudgeBackend,
  rejoinPermissionBackend,
  userBackend,
  useTestBackendsExcept,
} from '../../../../test/backend';
import LoggedInApp from '../../../LoggedInApp';
import { selectExchangeSources, selectFutureContributionsFund } from '../../../exchange/actions';
import { SecondPillarContributions } from '../../../common/apiModels';

describe('2nd pillar success screen after choosing a fund for contributions', () => {
  const server = setupServer();

  function renderSuccessScreen() {
    const history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);
    store.dispatch(selectFutureContributionsFund('EE3600109435'));
    store.dispatch(
      selectExchangeSources([
        { sourceFundIsin: 'EE3600019758', targetFundIsin: 'EE3600109435', percentage: 1 },
      ]),
    );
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

  const neverShows = (text: RegExp) =>
    main()
      .findByText(text, undefined, { timeout: 1500 })
      .then(
        () => false,
        () => true,
      );

  test('tells a contributing saver that their contributions go to the chosen fund from the next payment', async () => {
    renderSuccessScreen();

    expect(
      await main().findByText(/^Your future contributions will be directed to your selected/),
    ).toBeInTheDocument();
    expect(main().queryByText(/not paying II\spillar contributions/)).not.toBeInTheDocument();
  });

  test('names the day the fund units move in words, like the other dates on the screen', async () => {
    renderSuccessScreen();

    expect(
      await main().findByText(/^the first working day following [A-Z][a-z]+\s1,\s\d{4}\.$/),
    ).toBeInTheDocument();
  });

  test('tells a saver waiting out the five years that contributions go to the chosen fund once they start again, and the day they may rejoin', async () => {
    userBackend(server, { secondPillarContributions: stoppedContributions('2099-04-01') });
    rejoinPermissionBackend(server, { permitted: false });
    renderSuccessScreen();

    expect(
      await main().findByText(
        /^You are not paying II pillar contributions at the moment\. When they start again, they will go to your selected pension fund\./,
      ),
    ).toBeInTheDocument();
    expect(main().getByText('You can rejoin from April 1, 2099.')).toHaveClass('d-block');
    expect(main().queryByText(/next payment/)).not.toBeInTheDocument();
  });

  test('says nothing about future contributions to a saver whose contributions cannot restart after a payout', async () => {
    userBackend(server, { secondPillarContributions: stoppedContributions('2099-04-01') });
    rejoinPermissionBackend(server, {
      permitted: false,
      decision: 'CONTRIBUTIONS_CANNOT_RESTART',
    });
    renderSuccessScreen();

    expect(
      await main().findByRole('heading', { name: 'Application finished' }),
    ).toBeInTheDocument();
    expect(await neverShows(/not paying|contributions will/)).toBe(true);
  });

  test('tells a saver with a pending rejoin the day their contributions start going to the chosen fund', async () => {
    userBackend(server, { secondPillarContributions: stoppedContributions('2026-12-01') });
    rejoinPermissionBackend(server, { permitted: true });
    applicationsBackend(server, [
      {
        id: 9003,
        status: 'PENDING',
        creationTime: '2026-11-20T10:00:00Z',
        type: 'REJOIN',
        details: {
          cancellationDeadline: '2026-11-30T21:59:59.999999999Z',
          fulfillmentDate: '2027-05-01',
        },
      },
    ]);
    renderSuccessScreen();

    expect(
      await main().findByText(
        /^From May 1, 2027, your II\spillar contributions will go to your selected pension fund\./,
      ),
    ).toBeInTheDocument();
    expect(main().queryByText(/not paying/)).not.toBeInTheDocument();
  });
});
