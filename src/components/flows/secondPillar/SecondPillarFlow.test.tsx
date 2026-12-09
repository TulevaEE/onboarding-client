import { setupServer } from 'msw/node';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import { initializeConfiguration } from '../../config/config';
import LoggedInApp from '../../LoggedInApp';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import {
  applicationsBackend,
  mandatesBackend,
  nudgeBackend,
  rejoinPermissionBackend,
  userBackend,
  useTestBackendsExcept,
} from '../../../test/backend';
import { SIGN_MANDATE_SUCCESS } from '../../exchange/constants';

const server = setupServer();
let history: History;
let store: ReturnType<typeof createDefaultStore>;

function initializeComponent() {
  history = createMemoryHistory();
  store = createDefaultStore(history as any);
  login(store);

  renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(async () => {
  initializeConfiguration();

  useTestBackendsExcept(server, ['mandates', 'user']);
});

describe('2nd pillar flow', () => {
  beforeEach(() => {
    userBackend(server);
    initializeComponent();
    history.push('/2nd-pillar-flow');
  });

  test('does not ask someone with nothing left to transfer to transfer the rest', async () => {
    expect(
      await screen.findByText('Transfer your pension to Tuleva', undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Transfer the rest of your II\spillar/)).not.toBeInTheDocument();
  });

  test('asks for a signature when the fund switch nudge after a payment rate change leads here', async () => {
    nudgeBackend(server, { key: 'SECOND_PILLAR_TRANSFER', tag: 'nudge_second_pillar_transfer' });
    history.push('/2nd-pillar-payment-rate-success');
    store.dispatch({ type: SIGN_MANDATE_SUCCESS, signedMandateId: 99, pillar: 2 });

    userEvent.click(
      await screen.findByRole(
        'link',
        { name: /^Bring your II\spillar to Tuleva$/ },
        { timeout: 10_000 },
      ),
    );
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    userEvent.click(nextButton());

    expect(await screen.findByText(/I transfer future fund payments to/i)).toBeInTheDocument();
    expect(applicationFinished()).not.toBeInTheDocument();

    userEvent.click(confirmationCheckbox());
    mandatesBackend(
      server,
      {
        fundTransferExchanges: [
          { amount: 1, sourceFundIsin: 'EE3600019758', targetFundIsin: 'EE3600109435' },
        ],
        futureContributionFundIsin: 'EE3600109435',
        address: { countryCode: 'EE' },
      },
      2,
    );
    userEvent.click(signButton());

    expect(applicationFinished()).not.toBeInTheDocument();
    await expectSuccessScreen(true, true);
  }, 20_000);

  test('allows moving all external pension to stock Tuleva pension fund', async () => {
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    userEvent.click(nextButton());

    const selectionSentence = await screen.findByText(/I transfer future fund payments to/i);
    expect(
      within(selectionSentence).getByText('Tuleva World Stocks Pension Fund'),
    ).toBeInTheDocument();

    expect(signButton()).toBeDisabled();

    userEvent.click(confirmationCheckbox());
    expect(signButton()).toBeEnabled();

    const expectedRequest = {
      fundTransferExchanges: [
        {
          amount: 1,
          sourceFundIsin: 'EE3600019758',
          targetFundIsin: 'EE3600109435',
        },
      ],
      futureContributionFundIsin: 'EE3600109435',
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 2);

    userEvent.click(signButton());

    await expectSuccessScreen(true, true);
  }, 20_000);

  test('allows moving all external pension to bond Tuleva pension fund', async () => {
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    userEvent.click(bonds());

    userEvent.click(nextButton());

    const selectionSentence = await screen.findByText(/I transfer future fund payments to/i);
    expect(
      within(selectionSentence).getByText('Tuleva World Bonds Pension Fund'),
    ).toBeInTheDocument();

    expect(signButton()).toBeDisabled();

    userEvent.click(confirmationCheckbox());
    expect(signButton()).toBeEnabled();

    const expectedRequest = {
      fundTransferExchanges: [
        {
          amount: 1,
          sourceFundIsin: 'EE3600109435',
          targetFundIsin: 'EE3600109443',
        },
        {
          amount: 1,
          sourceFundIsin: 'EE3600019758',
          targetFundIsin: 'EE3600109443',
        },
      ],
      futureContributionFundIsin: 'EE3600109443',
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 2);

    userEvent.click(signButton());

    await expectSuccessScreen(true, true);
  }, 20_000);

  test('allows customizing the transfer', async () => {
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    // Verify the "Active fund" badge is rendered for the active fund
    const fundElement = await screen.findByText(/Swedbank Pension Fund K60/);
    expect(
      within(fundElement).getByText(/Active[\u00A0 ]choice/, { exact: false }),
    ).toBeInTheDocument();

    userEvent.click(screen.getByText('Transfer II pillar selectively'));

    if (!exchangeCurrentFundUnitsSwitch().checked) {
      userEvent.click(exchangeCurrentFundUnitsSwitch());
    }

    userEvent.selectOptions(
      screen.getAllByLabelText('Current fund')[0],
      'Swedbank Pension Fund K60',
    );
    userEvent.selectOptions(
      screen.getAllByLabelText('New fund')[0],
      'Tuleva World Stocks Pension Fund',
    );
    userEvent.type(screen.getAllByLabelText('Percentage')[0], '50');

    if (!directFutureContributionsSwitch().checked) {
      userEvent.click(directFutureContributionsSwitch());
    }

    userEvent.selectOptions(
      // eslint-disable-next-line testing-library/no-node-access
      screen.getByText('Select a fund').closest('select') as HTMLSelectElement,
      'Tuleva World Stocks Pension Fund',
    );

    userEvent.click(nextButton());

    const selectionSentence = await screen.findByText(/I transfer future fund payments to/i);
    expect(
      within(selectionSentence).getByText('Tuleva World Stocks Pension Fund'),
    ).toBeInTheDocument();

    expect(signButton()).toBeDisabled();

    userEvent.click(confirmationCheckbox());
    expect(signButton()).toBeEnabled();

    const expectedRequest = {
      fundTransferExchanges: [
        {
          amount: 1,
          sourceFundIsin: 'EE3600019758',
          targetFundIsin: 'EE3600109435',
        },
      ],
      futureContributionFundIsin: 'EE3600109435',
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 2);

    userEvent.click(signButton());

    await expectSuccessScreen(true, true);
  }, 20_000);

  test('allows transferring only existing fund units', async () => {
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    // Verify the "Active fund" badge is rendered for the active fund
    const fundElement = await screen.findByText(/Swedbank Pension Fund K60/);
    expect(
      within(fundElement).getByText(/Active[\u00A0 ]choice/, { exact: false }),
    ).toBeInTheDocument();

    userEvent.click(screen.getByText('Transfer II pillar selectively'));

    if (!exchangeCurrentFundUnitsSwitch().checked) {
      userEvent.click(exchangeCurrentFundUnitsSwitch());
    }

    if (directFutureContributionsSwitch().checked) {
      userEvent.click(directFutureContributionsSwitch());
    }

    userEvent.click(nextButton());

    expect(await screen.findByText(/Swedbank Pension Fund K60/i)).toBeInTheDocument();
    expect(await screen.findByText(/Tuleva World Stocks Pension Fund/i)).toBeInTheDocument();
    expect(await screen.findByText(/100%/i)).toBeInTheDocument();

    expect(signButton()).toBeDisabled();

    userEvent.click(confirmationCheckbox());
    expect(signButton()).toBeEnabled();

    const expectedRequest = {
      fundTransferExchanges: [
        {
          amount: 1,
          sourceFundIsin: 'EE3600019758',
          targetFundIsin: 'EE3600109435',
        },
      ],
      futureContributionFundIsin: null,
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 2);

    userEvent.click(signButton());

    await expectSuccessScreen(true, false);
  }, 20_000);
});

describe('2nd pillar flow for a saver who pays no contributions while waiting to rejoin', () => {
  beforeEach(() => {
    userBackend(server, {
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: '2099-04-01',
      },
    });
    rejoinPermissionBackend(server, { permitted: false });
    initializeComponent();
    history.push('/2nd-pillar-flow');
  });

  test('says their contributions go to the chosen fund once they start again, not from now on', async () => {
    expect(
      await screen.findByText(/Your pension account overview/i, undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        'Your existing funds will be transferred, and your portfolio will benefit from Tuleva’s low fees. You are not paying II pillar contributions at the moment. When they start again, they will go to the chosen fund. The transfer is free of charge.',
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        /^To get your existing funds to Tuleva as soon as possible, make the change by/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/^Your future contributions will be directed to Tuleva/),
    ).not.toBeInTheDocument();
  });
});

describe('2nd pillar flow for a saver whose pending rejoin restarts contributions', () => {
  beforeEach(() => {
    userBackend(server, {
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: '2026-12-01',
      },
    });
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
    initializeComponent();
    history.push('/2nd-pillar-flow');
  });

  test('names the day their contributions start going to the chosen fund', async () => {
    expect(
      await screen.findByText(
        'Your existing funds will be transferred, and your portfolio will benefit from Tuleva’s low fees. From May 1, 2027, your contributions will go to the chosen fund. The transfer is free of charge.',
        undefined,
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
  });
});

describe('2nd pillar flow for a saver whose contributions cannot restart after a payout', () => {
  beforeEach(() => {
    userBackend(server, {
      secondPillarContributions: {
        contributing: false,
        restartDate: null,
        rejoinPossibleFrom: null,
      },
    });
    rejoinPermissionBackend(server, { permitted: false, decision: 'CONTRIBUTIONS_CANNOT_RESTART' });
    initializeComponent();
    history.push('/2nd-pillar-flow');
  });

  test('speaks only of the transfer, not of contributions', async () => {
    expect(
      await screen.findByText(
        'Your existing funds will be transferred, and your portfolio will benefit from Tuleva’s low fees. The transfer is free of charge.',
        undefined,
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
  });
});

async function expectSuccessScreen(withCurrentFundUnits = true, withFutureContributions = true) {
  expect(
    await screen.findByRole('heading', { name: 'Application finished' }, { timeout: 10_000 }),
  ).toBeInTheDocument();

  if (withCurrentFundUnits) {
    expect(
      await screen.findByText('Your current fund units will be transferred on', { exact: false }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('the first working day following', { exact: false }),
    ).toBeInTheDocument();
  }

  if (withFutureContributions) {
    expect(
      await screen.findByText(
        'Your future contributions will be directed to your selected pension fund',
        { exact: false },
      ),
    ).toBeInTheDocument();

    expect(
      await screen.findByText('starting from the next payment', { exact: false }),
    ).toBeInTheDocument();
  }
}

const bonds = () => screen.getByText('Tuleva World Bonds Pension Fund');

const exchangeCurrentFundUnitsSwitch: () => HTMLInputElement = () =>
  screen.getByRole('switch', { name: /Exchange current fund units/i });
const directFutureContributionsSwitch: () => HTMLInputElement = () =>
  screen.getByRole('switch', { name: /Direct future contributions/i });
const nextButton = () => screen.getByRole('button', { name: 'Next step' });
const confirmationCheckbox = () => screen.getByRole('checkbox', { name: /I confirm/i });
const signButton = () => screen.getByRole('button', { name: 'Sign and send mandate' });
const applicationFinished = () => screen.queryByRole('heading', { name: 'Application finished' });
