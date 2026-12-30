import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import userEvent from '@testing-library/user-event';
import { createDefaultStore, login, renderWrapped } from '../../../../test/utils';
import { initializeConfiguration } from '../../../config/config';
import { nudgeBackend, useTestBackends } from '../../../../test/backend';
import LoggedInApp from '../../../LoggedInApp';

describe('When a user is making a third pillar payment', () => {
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

    history.push('/3rd-pillar-payment');
  });

  test('payment page is being shown', async () => {
    expect(await screen.findByText(/Contribution to Tuleva.s III.pillar.fund/)).toBeInTheDocument();
    const makePayment = await makePaymentButton();
    expect(makePayment).toBeDisabled();
  });

  test('can go back to the account page', async () => {
    userEvent.click(await screen.findByRole('link', { name: 'Back' }));

    await waitFor(() => expect(history.location.pathname).toBe('/account'));
  });

  test('can fill in amount', async () => {
    const input = await amountInput();
    userEvent.clear(input);
    userEvent.type(input, '23');
    expect(input.value).toBe('23');
  });

  test('sees the banks from outside Estonia grouped under other banks', async () => {
    const otherBanks = await screen.findByRole('group', { name: 'Other banks' });

    ['Revolut', 'Wise', 'Citadele', 'Bigbank', 'N26', 'Payment info'].forEach((bank) =>
      expect(within(otherBanks).getByLabelText(bank)).toBeInTheDocument(),
    );
    ['Swedbank', 'SEB', 'LHV', 'Luminor', 'Coop Pank'].forEach((bank) =>
      expect(within(otherBanks).queryByLabelText(bank)).not.toBeInTheDocument(),
    );
  });

  test('can select bank', async () => {
    const lhvBank = await lhvButton();
    userEvent.click(lhvBank);
    expect(lhvBank.value).toBe('on');
  });

  test('can start a one time payment', async () => {
    const amount = await amountInput();
    const lhvBank = await lhvButton();
    const makePayment = await makePaymentButton();
    userEvent.clear(amount);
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

  test('sees the bank transfer details instead of the banks when the amount is over the payment link limit', async () => {
    userEvent.click(await screen.findByLabelText('SEB'));
    const amount = await amountInput();
    userEvent.clear(amount);
    userEvent.type(amount, '15000,50');

    expect(
      await screen.findByRole('heading', { name: 'Make a deposit via bank transfer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(screen.getByText('15000.50 EUR')).toBeInTheDocument();
    expect(await confirmDoneLink()).toBeInTheDocument();
    expect(screen.queryByLabelText('SEB')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start payment' })).not.toBeInTheDocument();
  });

  test('can still start a payment at the payment link limit', async () => {
    const amount = await amountInput();
    userEvent.clear(amount);
    userEvent.type(amount, '14999,99');
    userEvent.click(await lhvButton());

    expect(await makePaymentButton()).toBeEnabled();
  });

  test.each([
    ['Wise', 'WISE'],
    ['Citadele', 'CITADELE'],
    ['Revolut', 'REVOLUT'],
    ['Bigbank', 'BIGBANK'],
    ['N26', 'N26'],
  ])('can start a one time payment from %s', async (bankName, paymentChannel) => {
    const amount = await amountInput();
    userEvent.clear(amount);
    userEvent.type(amount, '23');
    userEvent.click(await screen.findByLabelText(bankName));
    userEvent.click(await makePaymentButton());

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith(
        `https://sandbox-payments.montonio.com?payment_token=example.jwt.token.with.23.EUR.${paymentChannel}`,
      ),
    );
  });

  test('sees how to set up the recurring payment by hand in a bank with no standing order link', async () => {
    userEvent.click(await recurringPaymentOption());
    userEvent.click(await screen.findByLabelText('Revolut'));

    expect(
      await screen.findByRole('heading', {
        name: 'How to set up a recurring payment in your bank',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pay to:')).toBeInTheDocument();
    expect(screen.getByText('AS Pensionikeskus')).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(queryLogIntoInternetBankButton()).not.toBeInTheDocument();
    expect(await confirmDoneLink()).toBeInTheDocument();
  });

  test.each([
    ['Citadele', 'CITADELE'],
    ['Bigbank', 'BIGBANK'],
  ])(
    'sees how to set up the recurring payment in %s and opens its internet bank',
    async (bank, paymentChannel) => {
      userEvent.click(await recurringPaymentOption());
      userEvent.click(await screen.findByLabelText(bank));

      expect(
        await screen.findByRole('heading', {
          name: `How to set up a recurring payment in ${bank}`,
        }),
      ).toBeInTheDocument();
      expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();

      userEvent.click(await logIntoInternetBankButton());

      await waitFor(() =>
        expect(windowLocation).toHaveBeenCalledWith(
          `https://${paymentChannel}.EE/RECURRING.200.EUR`,
        ),
      );
    },
  );

  test('sees how to schedule the recurring payment in Wise and opens Wise', async () => {
    userEvent.click(await recurringPaymentOption());
    userEvent.click(await screen.findByLabelText('Wise'));

    expect(
      await screen.findByRole('heading', { name: 'How to set up a recurring payment in Wise' }),
    ).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(screen.getByText('30101119828, IK:39001011234, EE3600001707')).toBeInTheDocument();

    userEvent.click(await screen.findByRole('button', { name: 'Open Wise' }));

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith('https://WISE.EE/RECURRING.200.EUR'),
    );
  });

  test('reads the recurring payment confirmation before the back link', async () => {
    userEvent.click(await recurringPaymentOption());
    userEvent.click(await screen.findByLabelText('Wise'));

    expect(await screen.findByRole('link', { name: 'Yes, done' })).toBeInTheDocument();
    const linkNames = screen.getAllByRole('link').map((link) => link.textContent);

    expect(linkNames.indexOf('Yes, done')).toBeLessThan(linkNames.indexOf('Back'));
  });

  test('is told the Wise schedule is free but not that it can be changed in an internet bank', async () => {
    userEvent.click(await recurringPaymentOption());
    userEvent.click(await screen.findByLabelText('Wise'));

    expect(await screen.findByRole('button', { name: 'Open Wise' })).toBeInTheDocument();
    expect(screen.getByText(/Setting up a standing order is/)).toBeInTheDocument();
    expect(
      screen.queryByText('You can change your standing order in your internet bank at any time.'),
    ).not.toBeInTheDocument();
  });

  test('prefills the suggested single payment amount', async () => {
    const amount = await amountInput();
    expect(amount.value).toBe('1000');
  });

  test('prefills the suggested recurring amount when switching to recurring', async () => {
    const recurringPayment = await recurringPaymentOption();
    userEvent.click(recurringPayment);
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('200'));
  });

  test('can start a one time payment without changing the prefilled amount', async () => {
    const lhvBank = await lhvButton();
    const makePayment = await makePaymentButton();
    userEvent.click(lhvBank);
    userEvent.click(makePayment);

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith(
        'https://sandbox-payments.montonio.com?payment_token=example.jwt.token.with.1000.EUR.LHV',
      ),
    );
    expect(windowLocation).toHaveBeenCalledTimes(1);
  });

  test('can start a recurring payment', async () => {
    const recurringPayment = await recurringPaymentOption();
    const amount = await amountInput();
    const lhvBank = await lhvButton();
    userEvent.click(recurringPayment);
    userEvent.clear(amount);
    userEvent.type(amount, '34');
    userEvent.click(lhvBank);

    const logIntoInternetBank = await logIntoInternetBankButton();
    userEvent.click(logIntoInternetBank);

    await waitFor(() =>
      expect(windowLocation).toHaveBeenCalledWith('https://LHV.EE/RECURRING.34.EUR'),
    );
    expect(windowLocation).toHaveBeenCalledTimes(1);
  });

  test('shows a confirmation screen after the bank opens in a new tab for a recurring payment', async () => {
    const fakeWindow = { location: { replace: jest.fn() }, document: { write: jest.fn() } };
    const windowOpen = jest.spyOn(window, 'open').mockReturnValue(fakeWindow as unknown as Window);

    const recurringPayment = await recurringPaymentOption();
    const amount = await amountInput();
    const lhvBank = await lhvButton();
    userEvent.click(recurringPayment);
    userEvent.clear(amount);
    userEvent.type(amount, '34');
    userEvent.click(lhvBank);
    userEvent.click(await logIntoInternetBankButton());

    await waitFor(() =>
      expect(fakeWindow.location.replace).toHaveBeenCalledWith('https://LHV.EE/RECURRING.34.EUR'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Did you set up the recurring payment?' }),
    ).toBeInTheDocument();
    windowOpen.mockRestore();
  });

  test.each([
    ['Wise', 'WISE', 'Open Wise', 'EE362200221067235244'],
    ['Citadele', 'CITADELE', 'Log into internet bank', 'EE362200221067235244'],
    ['Bigbank', 'BIGBANK', 'Log into internet bank', 'EE362200221067235244'],
    ['Luminor', 'LUMINOR', 'Log into internet bank', 'EE961700017004379157'],
  ])(
    'keeps the details to copy on screen after %s opens in a new tab',
    async (bank, paymentChannel, openButton, pensionikeskusIban) => {
      const fakeWindow = { location: { replace: jest.fn() }, document: { write: jest.fn() } };
      const windowOpen = jest
        .spyOn(window, 'open')
        .mockReturnValue(fakeWindow as unknown as Window);

      userEvent.click(await recurringPaymentOption());
      userEvent.click(await screen.findByLabelText(bank));
      userEvent.click(await screen.findByRole('button', { name: openButton }));

      await waitFor(() =>
        expect(fakeWindow.location.replace).toHaveBeenCalledWith(
          `https://${paymentChannel}.EE/RECURRING.200.EUR`,
        ),
      );
      expect(
        screen.getByRole('heading', { name: `How to set up a recurring payment in ${bank}` }),
      ).toBeInTheDocument();
      expect(screen.getByText(pensionikeskusIban)).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Did you set up the recurring payment?' }),
      ).not.toBeInTheDocument();
      windowOpen.mockRestore();
    },
  );

  test('confirming the recurring payment shows the nudge from the server and cancels the payment reminder', async () => {
    const reminderCancellation = jest.fn();
    nudgeBackend(server, { key: 'SECOND_PILLAR_PAYMENT_RATE', tag: 'nudge_payment_rate' });
    server.use(
      rest.post(
        'http://localhost/v1/third-pillar-payment-reminders/cancellations',
        (req, res, ctx) => {
          reminderCancellation();
          return res(ctx.status(200), ctx.json({}));
        },
      ),
    );
    const fakeWindow = { location: { replace: jest.fn() }, document: { write: jest.fn() } };
    const windowOpen = jest.spyOn(window, 'open').mockReturnValue(fakeWindow as unknown as Window);

    const recurringPayment = await recurringPaymentOption();
    const lhvBank = await lhvButton();
    userEvent.click(recurringPayment);
    userEvent.click(lhvBank);
    userEvent.click(await logIntoInternetBankButton());
    userEvent.click(await screen.findByRole('button', { name: 'Yes, done' }));

    expect(
      await screen.findByRole('heading', { name: 'Recurring payment set up' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Increase your contribution' })).toHaveAttribute(
      'href',
      '/2nd-pillar-payment-rate',
    );
    await waitFor(() => expect(reminderCancellation).toHaveBeenCalled());
    windowOpen.mockRestore();
  });

  test('shows the account button and no nudge when the server decides on none', async () => {
    const fakeWindow = { location: { replace: jest.fn() }, document: { write: jest.fn() } };
    const windowOpen = jest.spyOn(window, 'open').mockReturnValue(fakeWindow as unknown as Window);

    const recurringPayment = await recurringPaymentOption();
    const lhvBank = await lhvButton();
    userEvent.click(recurringPayment);
    userEvent.click(lhvBank);
    userEvent.click(await logIntoInternetBankButton());
    userEvent.click(await screen.findByRole('button', { name: 'Yes, done' }));

    expect(
      await screen.findByRole('heading', { name: 'Recurring payment set up' }),
    ).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    expect(await main.findByRole('link', { name: 'My account' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(
      main.queryByRole('link', { name: 'Increase your contribution' }),
    ).not.toBeInTheDocument();
    windowOpen.mockRestore();
  });

  test('can see recurring payment details', async () => {
    const recurringPayment = await recurringPaymentOption();
    const lhvBank = await paymentInfoButton();
    userEvent.click(recurringPayment);
    userEvent.click(lhvBank);

    expect(await screen.findByText('Pay to:')).toBeInTheDocument();
    expect(screen.getByText('AS Pensionikeskus')).toBeInTheDocument();
    expect(screen.getByText('Account number:')).toBeInTheDocument();
    expect(screen.getByText('EE362200221067235244')).toBeInTheDocument();
    expect(screen.getByText('Payment description:')).toBeInTheDocument();
    expect(screen.getByText('30101119828, IK:39001011234, EE3600001707')).toBeInTheDocument();
  });

  test('can confirm the recurring payment after seeing other banks recurring payment details', async () => {
    const recurringPayment = await recurringPaymentOption();
    const amount = await amountInput();
    const paymentInfo = await paymentInfoButton();

    userEvent.click(recurringPayment);
    userEvent.type(amount, '34');
    userEvent.click(paymentInfo);
    userEvent.click(await confirmDoneLink());

    expect(
      await screen.findByRole('heading', { name: 'Recurring payment set up' }),
    ).toBeInTheDocument();
    expect(history.location.pathname).toBe('/3rd-pillar-recurring-success');
    expect(
      screen.getByText(
        'From now on you save into your third pillar automatically, without having to remember it.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'The first payment is on the date you chose, and you can change the amount in your internet bank whenever you need.',
      ),
    ).toBeInTheDocument();
  });

  test('can see Other bank payment details', async () => {
    const paymentInfo = await paymentInfoButton();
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
    ).toHaveTextContent('30101119828, IK:39001011234, EE3600001707');
    expect(screen.queryByText('Payment reference:')).not.toBeInTheDocument();
    expect(screen.queryByText('9876543210')).not.toBeInTheDocument();
  });

  test('can confirm the payment after seeing the other bank payment details', async () => {
    const amount = await amountInput();
    userEvent.clear(amount);
    userEvent.type(amount, '34');
    const paymentInfo = await paymentInfoButton();
    userEvent.click(paymentInfo);
    userEvent.click(await confirmDoneLink());

    expect(await screen.findByRole('heading', { name: 'Payment done' })).toBeInTheDocument();
    expect(history.location.pathname).toBe('/3rd-pillar-success');
    expect(
      screen.getByText(
        'Only 30% of people in Estonia save in the third pillar. You are one of them, and you are deliberately putting money aside for your future.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your new units will appear in your pension account by the end of the next working day. If you made the transfer over the weekend, you’ll see the new units in your pension account by Tuesday evening.',
      ),
    ).toBeInTheDocument();
  });

  test('can switch between Single and Recurring payment', async () => {
    const recurringPayment = await recurringPaymentOption();
    const amount = await amountInput();
    const lhvBank = await lhvButton();
    userEvent.click(recurringPayment);
    userEvent.clear(amount);
    userEvent.type(amount, '34');
    userEvent.click(lhvBank);
    expect(queryMakePaymentButton()).not.toBeInTheDocument();
    expect(await logIntoInternetBankButton()).toBeInTheDocument();
    expect(await confirmDoneLink()).toBeInTheDocument();

    const singlePayment = await singlePaymentOption();
    userEvent.click(singlePayment);
    expect(queryLogIntoInternetBankButton()).not.toBeInTheDocument();
    expect(await makePaymentButton()).toBeInTheDocument();
  });

  const singlePaymentOption = async () => screen.findByRole('radio', { name: /^Single\spayment/ });
  const recurringPaymentOption = async () =>
    screen.findByRole('radio', { name: /^Recurring\spayment/ });
  const amountInput: () => Promise<HTMLInputElement> = async () =>
    screen.findByLabelText('What is the payment amount?', {
      exact: false,
    });
  const lhvButton: () => Promise<HTMLInputElement> = async () => screen.findByLabelText('LHV');

  const paymentInfoButton = async () => screen.findByLabelText('Payment info');

  const makePaymentButton = async () => screen.findByRole('button', { name: 'Start payment' });
  const queryMakePaymentButton = () => screen.queryByRole('button', { name: 'Start payment' });

  const logIntoInternetBankButton = async () =>
    screen.findByRole('button', { name: 'Log into internet bank' });
  const queryLogIntoInternetBankButton = () =>
    screen.queryByRole('button', { name: 'Log into internet bank' });

  const confirmDoneLink = async () => screen.findByRole('link', { name: 'Yes, done' });
});
