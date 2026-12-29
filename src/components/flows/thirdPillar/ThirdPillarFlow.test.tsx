import { setupServer } from 'msw/node';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import { initializeConfiguration } from '../../config/config';
import LoggedInApp from '../../LoggedInApp';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import {
  mandatesBackend,
  pensionAccountStatementBackend,
  userBackend,
  userConversionBackend,
  useTestBackendsExcept,
} from '../../../test/backend';
import { FundBalance } from '../../common/apiModels';
import { mockSwedbankThirdPillarFundBalance } from '../../../test/backend-responses';

const server = setupServer();
let history: History;

function initializeComponent() {
  history = createMemoryHistory();
  const store = createDefaultStore(history as any);
  login(store);

  renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(async () => {
  initializeConfiguration();

  useTestBackendsExcept(server, ['user', 'userConversion', 'pensionAccountStatement', 'mandates']);
});

describe('3rd pillar flow', () => {
  test('allows opening 3rd pillar with a future contribution application', async () => {
    userBackend(server, { thirdPillarActive: false });
    userConversionBackend(
      server,
      {},
      { transfersComplete: false, selectionComplete: false, paymentComplete: false },
    );
    pensionAccountStatementBackend(server, []);
    initializeComponent();
    history.push('/3rd-pillar-flow');

    expect(await introText()).toBeInTheDocument();

    userEvent.click(nextButton());

    expect(await signatureConfirmationText()).toBeInTheDocument();
    expect(futureContributionText()).toBeInTheDocument();
    expect(targetFundName()).toBeInTheDocument();

    userEvent.click(confirmationCheckbox());

    userEvent.click(pepRadio());

    userEvent.click(residencyCheckbox());

    userEvent.selectOptions(occupationSelect(), 'Private sector');

    const expectedRequest = {
      fundTransferExchanges: [],
      futureContributionFundIsin: 'EE3600001707',
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 3);

    userEvent.click(sign());

    expect(await paymentStepHeading()).toBeInTheDocument();
  }, 20_000);

  test('allows transferring 3rd pillar to Tuleva', async () => {
    userBackend(server, { thirdPillarActive: false });
    userConversionBackend(
      server,
      {},
      { transfersComplete: false, selectionComplete: false, paymentComplete: false },
    );
    pensionAccountStatementBackend(server, [mockSwedbankThirdPillarFundBalance, tulevaFund]);
    initializeComponent();
    history.push('/3rd-pillar-flow');

    expect(await introText()).toBeInTheDocument();

    userEvent.click(nextButton());

    expect(await yourAvailableUnitsText()).toBeInTheDocument();
    expect(sourceFundName()).toBeInTheDocument();

    userEvent.click(nextButton());

    expect(await signatureConfirmationText()).toBeInTheDocument();
    expect(queryFutureContributionText()).not.toBeInTheDocument();

    expect(currentFundUnitsText()).toBeInTheDocument();
    expect(sourceFundName()).toBeInTheDocument();
    expect(targetFundName()).toBeInTheDocument();

    userEvent.click(confirmationCheckbox());
    userEvent.click(pepRadio());
    userEvent.click(residencyCheckbox());
    userEvent.selectOptions(occupationSelect(), 'Private sector');

    const expectedRequest = {
      fundTransferExchanges: [
        {
          amount: 1,
          sourceFundIsin: 'EE3600001822',
          targetFundIsin: 'EE3600001707',
        },
      ],
      futureContributionFundIsin: null, // since it's already active
      address: { countryCode: 'EE' },
    };
    mandatesBackend(server, expectedRequest, 3);

    userEvent.click(sign());
    expect(await paymentStepHeading()).toBeInTheDocument();
  }, 20_000);
});

describe('one-off payment link on the select sources step', () => {
  const openFlow = (flowPath: string) => {
    initializeComponent();
    history.push(flowPath);
  };

  const sourceFundsListed = async () => {
    await waitFor(() => expect(sourceFundName()).toBeInTheDocument());
    expect(await yourAvailableUnitsText()).toBeInTheDocument();
  };

  const recordClicks = () => {
    const clicks: Record<string, unknown>[] = [];
    server.use(
      rest.post('http://localhost/v1/t', (req, res, ctx) => {
        const { type, data } = req.body as { type: string; data: Record<string, unknown> };
        if (type === 'CLICK') {
          clicks.push(data);
        }
        return res(ctx.json({}));
      }),
    );
    return clicks;
  };

  beforeEach(() => {
    userBackend(server, { thirdPillarActive: true });
    userConversionBackend(
      server,
      {},
      { transfersComplete: false, selectionComplete: false, paymentComplete: false },
    );
    pensionAccountStatementBackend(server, [mockSwedbankThirdPillarFundBalance]);
  });

  test('takes a saver whose fund selection is elsewhere to the payment page and logs the click', async () => {
    const clicks = recordClicks();
    openFlow('/3rd-pillar-flow');
    await sourceFundsListed();
    expect(oneOffPaymentExplanation()).toBeInTheDocument();

    userEvent.click(oneOffPaymentLink());

    expect(await paymentStepHeading()).toBeInTheDocument();
    expect(history.location.pathname).toBe('/3rd-pillar-payment');
    await waitFor(() =>
      expect(clicks).toEqual([
        expect.objectContaining({
          target: 'thirdPillarFlowSelectSources.oneOffPayment',
          destination: '/3rd-pillar-payment',
        }),
      ]),
    );
  });

  test('is hidden from a saver without an open III pillar', async () => {
    userBackend(server, { thirdPillarActive: false });
    openFlow('/3rd-pillar-flow');
    expect(await introText()).toBeInTheDocument();
    userEvent.click(nextButton());
    await sourceFundsListed();

    expect(queryOneOffPaymentLink()).not.toBeInTheDocument();
  });

  test('is hidden in the partner flow', async () => {
    openFlow('/partner/3rd-pillar-flow');
    await sourceFundsListed();

    expect(queryOneOffPaymentLink()).not.toBeInTheDocument();
  });
});

const oneOffPaymentName = { name: 'I only want to make a single payment' };

const oneOffPaymentLink = () => screen.getByRole('link', oneOffPaymentName);

const queryOneOffPaymentLink = () => screen.queryByRole('link', oneOffPaymentName);

const oneOffPaymentExplanation = () =>
  screen.getByText(/^This payment goes to the Tuleva III Pillar Pension Fund\./);

const nextButton = () =>
  screen.getByRole('button', {
    name: /Next step/i,
  });

const introText = () => screen.findByText(/This account is in pensions registry/i);

const yourAvailableUnitsText = () => screen.findByText(/Your available III pillar units/i);

const signatureConfirmationText = () => screen.findByText(/By signing i confirm that:/i);

const futureContributionText = () =>
  screen.getByText(/i wish to transfer my supplementary pension fund contributions to:/i);

const queryFutureContributionText = () =>
  screen.queryByText(/i wish to transfer my supplementary pension fund contributions to:/i);

const targetFundName = () => screen.getByText(/Tuleva III Samba Pensionifond/i);

const currentFundUnitsText = () => screen.getByText(/I wish to exchange current fund units for:/i);

const sourceFundName = () => screen.getByText(/Swedbank III Pillar Pension Fund/i);

const confirmationCheckbox = () =>
  screen.getByRole('checkbox', {
    name: /I have had the chance to view all supplementary pension funds’ terms and prospectuses/i,
  });

const pepRadio = () =>
  screen.getByRole('radio', {
    name: /I am not a politically exposed person/i,
  });

const residencyCheckbox = () =>
  screen.getByRole('checkbox', {
    name: /I am currently or have been in the past Estonian resident/i,
  });

const occupationSelect = () =>
  screen.getByRole('combobox', {
    name: /Occupation/i,
  });

const sign = () =>
  screen.getByRole('button', {
    name: /Sign and send mandate/i,
  });

const paymentStepHeading = () =>
  screen.findByRole(
    'heading',
    { name: /Contribution to Tuleva’s III pillar fund/i },
    { timeout: 10_000 },
  );

const tulevaFund: FundBalance = {
  fund: {
    fundManager: { name: 'Tuleva' },
    isin: 'EE3600001707',
    name: 'Tuleva III Samba Pensionifond',
    managementFeeRate: 0.003,
    pillar: 3,
    ongoingChargesFigure: 0.0029,
    status: 'ACTIVE',
    inceptionDate: '2017-01-01',
    nav: 1,
  },
  value: 5699.36,
  unavailableValue: 0,
  currency: 'EUR',
  activeContributions: true,
  contributions: 9876.54,
  subtractions: 0,
  profit: -1876.54,
  units: 5699.36 / 1,
};
