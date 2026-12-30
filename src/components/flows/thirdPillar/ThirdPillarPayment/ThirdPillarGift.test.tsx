import { setupServer } from 'msw/node';
import { screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import userEvent from '@testing-library/user-event';
import { createDefaultStore, login, renderWrapped } from '../../../../test/utils';
import { initializeConfiguration } from '../../../config/config';
import { useTestBackends } from '../../../../test/backend';
import LoggedInApp from '../../../LoggedInApp';

describe('When a user is making a third pillar gift', () => {
  const server = setupServer();
  let history: History;

  const windowLocation = jest.fn();
  Object.defineProperty(window, 'location', {
    value: {
      replace: windowLocation,
    },
  });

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

    useTestBackends(server);

    initializeComponent();

    history.push('/3rd-pillar-gift');
  });

  test('gift page is being shown', async () => {
    expect(
      await screen.findByRole('heading', { name: /^A gift to a loved one’s III\spillar$/ }),
    ).toBeInTheDocument();
    const makePayment = await makePaymentButton();
    expect(makePayment).toBeDisabled();
  });

  test('tells the giver to check that the recipient has a III pillar and who gets the tax refund', async () => {
    expect(
      await screen.findByText(
        'You can also contribute to a loved one’s III pillar. Before you do, check that their III pillar is open, otherwise the money comes back. The income tax refund goes to the recipient.',
      ),
    ).toBeInTheDocument();
  });

  test('can fill in amount', async () => {
    const input = await amountInput();
    userEvent.type(input, '23');
    expect(input.value).toBe('23');
  });

  test('can select bank', async () => {
    const lhvBank = await lhvButton();
    userEvent.click(lhvBank);
    expect(lhvBank.value).toBe('on');
  });

  test('can start a one time payment', async () => {
    const personalCode = await personalCodeInput();
    const amount = await amountInput();
    const lhvBank = await lhvButton();
    const makePayment = await makePaymentButton();
    userEvent.type(personalCode, '49001011238');
    userEvent.type(amount, '23');
    userEvent.click(lhvBank);
    userEvent.click(makePayment);

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith(
        'https://sandbox-payments.montonio.com?payment_token=example.jwt.token.with.23.EUR.LHV',
      ),
    );
    expect(windowLocation).toHaveBeenCalledTimes(1);
  });

  test('sees the bank transfer details instead of the banks when the gift is over the payment link limit', async () => {
    userEvent.type(await personalCodeInput(), '49001011238');
    userEvent.type(await amountInput(), '15000');

    expect(
      await screen.findByRole('heading', { name: 'Make a deposit via bank transfer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(screen.queryByLabelText('SEB')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start payment' })).not.toBeInTheDocument();
  });

  test('keeps showing the banks over the payment link limit until the recipient is known', async () => {
    userEvent.type(await amountInput(), '15000');

    expect(await screen.findByLabelText('SEB')).toBeInTheDocument();
    expect(await makePaymentButton()).toBeDisabled();
  });

  test.each([
    ['Wise', 'WISE'],
    ['Citadele', 'CITADELE'],
    ['Revolut', 'REVOLUT'],
    ['Bigbank', 'BIGBANK'],
    ['N26', 'N26'],
  ])('can give a payment from %s', async (bankName, paymentChannel) => {
    userEvent.type(await personalCodeInput(), '49001011238');
    userEvent.type(await amountInput(), '23');
    userEvent.click(await screen.findByLabelText(bankName));
    userEvent.click(await makePaymentButton());

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith(
        `https://sandbox-payments.montonio.com?payment_token=example.jwt.token.with.23.EUR.${paymentChannel}`,
      ),
    );
  });

  test('can see Other bank payment details', async () => {
    const personalCode = await personalCodeInput();
    const amount = await amountInput();
    const paymentInfo = await paymentInfoButton();
    userEvent.type(personalCode, '49001011238');
    userEvent.type(amount, '23');
    userEvent.click(paymentInfo);

    expect(await screen.findByText('Pay to:')).toBeInTheDocument();
    expect(screen.getByText('AS Pensionikeskus')).toBeInTheDocument();
    expect(screen.getByText('Account number:')).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(screen.queryByText('EE141010220263146225')).not.toBeInTheDocument();
    expect(screen.queryByText('EE547700771002908125')).not.toBeInTheDocument();
    expect(screen.queryByText('EE961700017004379157')).not.toBeInTheDocument();
    expect(screen.getByText('Payment description:')).toBeInTheDocument();
    expect(
      screen.getByText('30101119828', {
        exact: false,
      }),
    ).toHaveTextContent('30101119828, IK:49001011238, EE3600001707');
    expect(screen.queryByText('Payment reference:')).not.toBeInTheDocument();
    expect(screen.queryByText('9876543210')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Your payment will reach Tuleva III Pillar Pension Fund by the end of the next working day.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/your third pillar account/)).not.toBeInTheDocument();
  });

  test('can go back to account page after seeing the other bank payment details', async () => {
    const personalCode = await personalCodeInput();
    userEvent.type(personalCode, '49001011238');
    const amount = await amountInput();
    userEvent.type(amount, '34');
    const paymentInfo = await paymentInfoButton();
    userEvent.click(paymentInfo);
    const backToAccountPage = await backToAccountPageButton();
    userEvent.click(backToAccountPage);

    expect(await screen.findByText('Hi, John Doe')).toBeInTheDocument();
  });

  const personalCodeInput: () => Promise<HTMLInputElement> = async () =>
    screen.findByLabelText('Who should receive the gift?', {
      exact: false,
    });
  const amountInput: () => Promise<HTMLInputElement> = async () =>
    screen.findByLabelText('How much would you like to give?', {
      exact: false,
    });
  const lhvButton: () => Promise<HTMLInputElement> = async () => screen.findByLabelText('LHV');

  const paymentInfoButton = async () => screen.findByLabelText('Payment info');

  const makePaymentButton = async () => screen.findByRole('button', { name: 'Start payment' });

  const backToAccountPageButton = async () => screen.findByText('Back to account page');
});
