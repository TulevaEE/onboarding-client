import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import { initializeConfiguration } from '../../config/config';
import {
  expectedIncomeCorrectionBackend,
  taxDataConsentBackend,
  thirdPillarTaxHeadroomBackend,
  useTestBackends,
  yearlyIncomeBackend,
} from '../../../test/backend';
import {
  getMobileSignatureResponse,
  getMobileSignatureStatusResponse,
  mockThirdPillarTaxHeadroom,
} from '../../../test/backend-responses';
import LoggedInApp from '../../LoggedInApp';

const server = setupServer();
let history: History;

const expectedMonths = (year: number, firstMonth: number, amounts: number[]) =>
  amounts.map((amount, index) => ({
    month: `${year}-${String(firstMonth + index).padStart(2, '0')}`,
    amount,
    source: 'ESTIMATED' as const,
  }));

const USED_UP_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  paid: 4500,
  remaining: 0,
  refund: 0,
  monthlyPayment: 0,
};
const HIGH_EARNER_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  knownIncome: 52000,
  expectedIncome: expectedMonths(2026, 11, [5200, 5200]),
  paid: 2000,
  limit: 6000,
  limitCertainty: 'CERTAIN' as const,
  remaining: 4000,
  refund: 880,
  monthlyPayment: 500,
};
const JANUARY_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  year: 2027,
  knownIncome: 0,
  incomeKnownThrough: null,
  expectedIncome: expectedMonths(2027, 1, [...Array(11).fill(2300), 4700]),
  expectedIncomeBasis: 'LAST_YEAR' as const,
  paid: 0,
  monthsLeft: 12,
  remaining: 4500,
  refund: 990,
  paymentSuggestion: 'RECURRING' as const,
};
const NO_TAX_WIN_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  knownIncome: 6000,
  expectedIncome: expectedMonths(2026, 11, [600, 600]),
  paid: 0,
  limit: 0,
  remaining: 0,
  refund: 0,
  monthlyPayment: 0,
};
const NO_DATA_HEADROOM = {
  ...NO_TAX_WIN_HEADROOM,
  knownIncome: 0,
  incomeKnownThrough: null,
  expectedIncome: expectedMonths(2026, 1, Array(12).fill(0)),
  expectedIncomeBasis: 'NO_DATA' as const,
};
const DECEMBER_BONUS_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  expectedIncome: [
    { month: '2026-11', amount: 2500, source: 'ESTIMATED' as const },
    { month: '2026-12', amount: 12500, source: 'CORRECTED' as const },
  ],
  limit: 6000,
  remaining: 2740,
  refund: 602,
  monthlyPayment: 500,
};

const YEARLY_INCOME_HEADROOM = {
  ...mockThirdPillarTaxHeadroom,
  expectedIncome: [
    { month: '2026-11', amount: 4000, source: 'CORRECTED' as const },
    { month: '2026-12', amount: 4000, source: 'CORRECTED' as const },
  ],
  limit: 4950,
  remaining: 1690,
  refund: 371,
  monthlyPayment: 412,
};

function pdfOpensInNewTab() {
  const openedUrls: string[] = [];
  URL.createObjectURL = jest.fn(() => 'blob:tax-data-consent');
  URL.revokeObjectURL = jest.fn();
  jest.spyOn(window, 'open').mockImplementation((url) => {
    openedUrls.push(String(url));
    return {} as Window;
  });
  return () => openedUrls;
}

function openApp(path: string) {
  history = createMemoryHistory();
  const store = createDefaultStore(history as any);
  login(store);
  renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
  history.push(path);
}

const openMonths = () => userEvent.click(screen.getByRole('button', { name: 'By month' }));

const amountInput = async () =>
  (await screen.findByLabelText('What is the payment amount?')) as HTMLInputElement;

const recurringAmountInput = async () =>
  (await screen.findByLabelText('What is the recurring payment amount?')) as HTMLInputElement;

const ESTIMATE_TITLE =
  /^This year you can pay about this much more into your III\spillar with a tax win$/;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  initializeConfiguration();
  useTestBackends(server);
});

describe('III pillar tax win headroom', () => {
  test('signs a consent for tax data and shows how much more can be put in with a tax win', async () => {
    const backend = taxDataConsentBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom');

    expect(
      await screen.findByRole('heading', {
        name: /^How much can you pay into your III\spillar with a tax win this year\?$/,
      }),
    ).toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByText('9876')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
    expect(backend.consentApproved()).toBe(true);
    expect(history.location.pathname).toBe('/3rd-pillar-tax-headroom/result');
    expect(screen.getByText(/^1240\s€$/)).toBeVisible();
    expect(screen.getByText(/of income tax back on it next year/)).toHaveTextContent(
      /^You get about 272\s€ of income tax back on it next year\.$/,
    );
    expect(screen.getByText(/This is not tax advice\.$/)).toHaveTextContent(
      /^This is an estimate based on the Tax and Customs Board's data, the income you entered and this year's payments into your III\spillar funds\. It does not include your employer's future payments or payments into an insurance policy\. The amounts may change, and your actual tax refund is settled in your tax return\. This is not tax advice\.$/,
    );
  });

  test('says before signing what the consent covers, how long it lasts and how to withdraw it', async () => {
    taxDataConsentBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom');

    expect(
      await screen.findByText(/^Benefits, pensions and III\spillar contributions$/),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Of these, we use and keep only/)).toHaveTextContent(
      /^Of these, we use and keep only the monthly totals of payments and dividends, and of the unemployment insurance and funded pension contributions withheld from the payments\. We do not use or keep the rest\.$/,
    );
    expect(screen.getByText(/^We ask for the data only when/)).toHaveTextContent(
      /^We ask for the data only when you are logged in\. The consent is valid for 3\syears, and you can withdraw it at any time at eesti\.ee\. When the consent ends or you withdraw it, we delete the data within 30\sdays\.$/,
    );
    expect(screen.getByRole('link', { name: 'at eesti.ee' })).toHaveAttribute(
      'href',
      'https://www.eesti.ee/et/nousolek/minu-nousolekud',
    );
    expect(screen.getByText(/^We may also use this data/)).toHaveTextContent(
      /^We may also use this data for the customer due diligence the law requires, for example to check your contributions\. We make no separate requests for it\. Data used for due diligence is kept for 5\syears after the client relationship ends, as the law requires\.$/,
    );
  });

  test('goes straight to the result when the person has already approved the consent elsewhere', async () => {
    taxDataConsentBackend(server, mockThirdPillarTaxHeadroom, 'APPROVED');

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
    expect(screen.queryByText('9876')).not.toBeInTheDocument();
  });

  test('keeps waiting for the tax data when the person presses sign again meanwhile', async () => {
    let approved = false;
    const heldFetches: (() => void)[] = [];
    server.use(
      rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => {
        approved = true;
        return res(ctx.json({ id: 1, status: 'APPROVED' }));
      }),
      rest.get('http://localhost/v1/third-pillar/tax-headroom', async (req, res, ctx) => {
        if (!approved) {
          return res(ctx.status(204));
        }
        await new Promise<void>((release) => heldFetches.push(release));
        return res(ctx.json(mockThirdPillarTaxHeadroom));
      }),
    );

    openApp('/3rd-pillar-tax-headroom');

    const sign = await screen.findByRole('button', { name: 'Sign the consent' });
    userEvent.click(sign);
    await waitFor(() => expect(heldFetches).toHaveLength(1));
    userEvent.click(sign);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    heldFetches.forEach((release) => release());
    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
  });

  test('shows the consent document before it is signed', async () => {
    taxDataConsentBackend(server, mockThirdPillarTaxHeadroom);
    const openedUrls = pdfOpensInNewTab();

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'View the consent' }));

    await waitFor(() => expect(openedUrls()).toEqual(['blob:tax-data-consent']));
  });

  test('says when the tax data cannot be fetched after signing', async () => {
    const backend = taxDataConsentBackend(server, mockThirdPillarTaxHeadroom);
    server.use(
      rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
        res(ctx.status(backend.consentApproved() ? 503 : 204)),
      ),
    );

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^We could not get your data from the Tax and Customs Board right now\. Please try again later\.$/,
    );
  });

  test.each(['Sign the consent', 'View the consent'])(
    'says when the consent cannot be had to %s',
    async (button) => {
      thirdPillarTaxHeadroomBackend(server);
      server.use(
        rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => res(ctx.status(503))),
      );

      openApp('/3rd-pillar-tax-headroom');

      userEvent.click(await screen.findByRole('button', { name: button }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /^We could not get the consent right now\. Please try again later\.$/,
      );
    },
  );

  test('asks for a new consent to sign after the consent service rejected the signed one', async () => {
    let consentsCreated = 0;
    let approved = false;
    server.use(
      rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => {
        consentsCreated += 1;
        return res(ctx.json({ id: consentsCreated, status: 'AWAITING_SIGNATURE' }));
      }),
      rest.put('http://localhost/v1/tax-data-consents/:id/signature/smart-id', (req, res, ctx) =>
        res(ctx.json(getMobileSignatureResponse())),
      ),
      rest.get(
        'http://localhost/v1/tax-data-consents/1/signature/smart-id/status',
        (req, res, ctx) => res(ctx.status(422)),
      ),
      rest.get(
        'http://localhost/v1/tax-data-consents/2/signature/smart-id/status',
        (req, res, ctx) => {
          approved = true;
          return res(ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
        },
      ),
      rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
        approved ? res(ctx.json(mockThirdPillarTaxHeadroom)) : res(ctx.status(204)),
      ),
    );

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'Sign the consent' }));
    userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    userEvent.click(screen.getByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
    expect(consentsCreated).toBe(2);
  });

  test('offers no consent to view once it is approved and the tax data could not be fetched', async () => {
    let approved = false;
    server.use(
      rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) =>
        res(ctx.json({ id: 1, status: 'AWAITING_SIGNATURE' })),
      ),
      rest.put('http://localhost/v1/tax-data-consents/1/signature/smart-id', (req, res, ctx) =>
        res(ctx.json(getMobileSignatureResponse())),
      ),
      rest.get(
        'http://localhost/v1/tax-data-consents/1/signature/smart-id/status',
        (req, res, ctx) => {
          approved = true;
          return res(ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
        },
      ),
      rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
        res(ctx.status(approved ? 503 : 204)),
      ),
    );

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/^We could not get your data/);
    expect(screen.queryByRole('button', { name: 'View the consent' })).not.toBeInTheDocument();
  });

  test('fetches the tax data afresh after signing even when an earlier fetch is still under way', async () => {
    let approved = false;
    let headroomRequests = 0;
    let releaseEarlierFetch = () => {};
    server.use(
      rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => {
        approved = true;
        return res(ctx.json({ id: 1, status: 'APPROVED' }));
      }),
      rest.get('http://localhost/v1/third-pillar/tax-headroom', async (req, res, ctx) => {
        headroomRequests += 1;
        if (approved) {
          return res(ctx.json(mockThirdPillarTaxHeadroom));
        }
        if (headroomRequests > 1) {
          await new Promise<void>((release) => {
            releaseEarlierFetch = release;
          });
        }
        return res(ctx.status(204));
      }),
    );

    openApp('/3rd-pillar-tax-headroom');

    const sign = await screen.findByRole('button', { name: 'Sign the consent' });
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(headroomRequests).toBe(2));
    userEvent.click(sign);

    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeVisible();
    releaseEarlierFetch();
  });

  test('asks to sign a new consent when the signed one turns out to be no longer valid', async () => {
    let consentsCreated = 0;
    let approvedConsent = 0;
    server.use(
      rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => {
        consentsCreated += 1;
        return res(ctx.json({ id: consentsCreated, status: 'AWAITING_SIGNATURE' }));
      }),
      rest.put('http://localhost/v1/tax-data-consents/:id/signature/smart-id', (req, res, ctx) =>
        res(ctx.json(getMobileSignatureResponse())),
      ),
      rest.get(
        'http://localhost/v1/tax-data-consents/:id/signature/smart-id/status',
        (req, res, ctx) => {
          approvedConsent = Number(req.params.id);
          return res(ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
        },
      ),
      rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
        approvedConsent === 2 ? res(ctx.json(mockThirdPillarTaxHeadroom)) : res(ctx.status(204)),
      ),
    );

    openApp('/3rd-pillar-tax-headroom');

    userEvent.click(await screen.findByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^The consent is no longer valid\. Please sign it again\.$/,
    );
    expect(
      screen.queryByText('Asking the Tax and Customs Board for your data'),
    ).not.toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'Sign the consent' }));

    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
    expect(consentsCreated).toBe(2);
  });

  test('shows how the remaining amount was calculated', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByText('How we calculated this'));

    const breakdown = screen.getByRole('table');
    expect(
      within(breakdown).getByRole('row', { name: /Income January–October .*25\s000\s€/ }),
    ).toBeInTheDocument();
    expect(within(breakdown).getByLabelText('Income this year')).toHaveValue('30000');
    expect(within(breakdown).getByText(/^We estimated the remaining months/)).toHaveTextContent(
      /^We estimated the remaining months from recent months\. Add bonuses too, and income you will declare in this year's tax return, such as dividends, rental income, interest and gains from selling property\. Only income that reaches your account this year counts: a December salary paid in January counts towards next year\.$/,
    );
    expect(within(breakdown).queryByLabelText('Expected income November')).not.toBeInTheDocument();
    openMonths();
    expect(within(breakdown).getByLabelText('Expected income November')).toHaveValue('2500');
    expect(within(breakdown).getByLabelText('Expected income December')).toHaveValue('2500');
    expect(
      within(breakdown).getByRole('row', {
        name: /Tax win limit .* ~\s?4\s500\s€/,
      }),
    ).toBeInTheDocument();
    expect(
      within(breakdown).getByRole('row', { name: /Paid into III\spillar this year −3\s260\s€/ }),
    ).toBeInTheDocument();
    expect(
      within(breakdown).getByRole('row', { name: /You can still put in 1\s240\s€/ }),
    ).toBeInTheDocument();
  });

  test("shows amounts that add up when this year's payments have cents", async () => {
    thirdPillarTaxHeadroomBackend(server, {
      ...mockThirdPillarTaxHeadroom,
      paid: 3260.5,
      remaining: 1239,
    });

    openApp('/3rd-pillar-tax-headroom/result');

    expect(await screen.findByText('Paid')).toHaveTextContent(/^Paid 3261\s€$/);
    userEvent.click(screen.getByText('How we calculated this'));
    const breakdown = screen.getByRole('table');
    expect(
      within(breakdown).getByRole('row', { name: /Paid into III\spillar this year −3\s261\s€/ }),
    ).toBeInTheDocument();
    expect(
      within(breakdown).getByRole('row', { name: /You can still put in 1\s239\s€/ }),
    ).toBeInTheDocument();
  });

  test('marks the limit as an estimate while part of the year is still a guess', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(await screen.findByText(/Your limit/)).toHaveTextContent(/^Your limit ~4500\s€$/);
  });

  test('says which months the calculation guesses', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(await screen.findByText(/For the remaining months/)).toHaveTextContent(
      /^For the remaining months we assumed 2500\s€ a month\./,
    );
  });

  test('shows the limit as exact once declared income alone reaches the 6000 € cap', async () => {
    thirdPillarTaxHeadroomBackend(server, HIGH_EARNER_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(
      await screen.findByRole('heading', {
        name: /^This year you can pay this much more into your III\spillar with a tax win$/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your limit/)).toHaveTextContent(/^Your limit 6000\s€$/);
    expect(screen.getByText(/^4000\s€$/)).toBeVisible();
    expect(screen.getByText(/of income tax back on it next year/)).toHaveTextContent(
      /^You get 880\s€ of income tax back on it next year\.$/,
    );
    expect(screen.queryByText(/For the remaining months/)).not.toBeInTheDocument();
  });

  test('saves the income the person expects for a month, like a December bonus, and shows the new amount', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const corrections = expectedIncomeCorrectionBackend(server, DECEMBER_BONUS_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');

    expect(await screen.findByText(/^2740\s€$/)).toBeVisible();
    expect(corrections()).toEqual([{ month: '2026-12', amount: 12500 }]);
    expect(screen.getByText(/Your limit/)).toHaveTextContent(/^Your limit ~6000\s€$/);

    userEvent.click(screen.getByRole('link', { name: 'Make a payment' }));

    expect((await amountInput()).value).toBe('2740');
  });

  test('saves an income the person changed just before leaving the page', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const corrections = expectedIncomeCorrectionBackend(server, DECEMBER_BONUS_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');
    userEvent.click(screen.getByRole('link', { name: 'Back to account page' }));

    await waitFor(() => expect(corrections()).toEqual([{ month: '2026-12', amount: 12500 }]));
  });

  test('shows the figures of a saved income while the next change still waits', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          await new Promise<void>((release) => heldSaves.push(release));
          return res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '1250');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    userEvent.type(december, '0');
    heldSaves[0]();

    expect(await screen.findByText(/^2740\s€$/)).toBeVisible();
    await waitFor(() => expect(heldSaves).toHaveLength(2));
    heldSaves[1]();
  });

  test('keeps a newer income in its field when an earlier change is saved meanwhile', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          const { amount } = req.body as { amount: number };
          await new Promise<void>((release) => heldSaves.push(release));
          return res(
            ctx.json({
              ...DECEMBER_BONUS_HEADROOM,
              expectedIncome: [
                DECEMBER_BONUS_HEADROOM.expectedIncome[0],
                { month: '2026-12', amount, source: 'CORRECTED' },
              ],
            }),
          );
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '1250');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    userEvent.type(december, '0');
    userEvent.tab();
    heldSaves[0]();
    expect(await screen.findByText(/^2740\s€$/)).toBeVisible();

    expect(december).toHaveValue('12500');
    await waitFor(() => expect(heldSaves).toHaveLength(2));
    heldSaves[1]();
    await waitFor(() => expect(screen.getByRole('link', { name: 'Make a payment' })).toBeVisible());
    expect(december).toHaveValue('12500');
  });

  test('says a change could not be saved even when another change is waiting', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          if (req.params.month === '2026-12') {
            await new Promise<void>((release) => heldSaves.push(release));
            return res(ctx.status(500));
          }
          return res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    const november = screen.getByLabelText('Expected income November');
    userEvent.clear(november);
    userEvent.type(november, '3000');
    heldSaves[0]();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^We could not save the change\. Please try again\.$/,
    );
  });

  test('shows an income changed just before leaving the page on the account page', async () => {
    let corrected = false;
    let headroomRequests = 0;
    let answerCorrection = () => {};
    const correctionAnswered = new Promise<void>((resolve) => {
      answerCorrection = resolve;
    });
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    server.use(
      rest.get('http://localhost/v1/third-pillar/tax-headroom', async (req, res, ctx) => {
        headroomRequests += 1;
        const headroom = corrected ? DECEMBER_BONUS_HEADROOM : mockThirdPillarTaxHeadroom;
        if (headroomRequests > 1 && !corrected) {
          await correctionAnswered;
          await wait(20);
        }
        return res(ctx.json(headroom));
      }),
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          await wait(30);
          corrected = true;
          setTimeout(answerCorrection, 0);
          return res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');
    userEvent.click(screen.getByRole('link', { name: 'Back to account page' }));
    expect(await screen.findByText(/in with a tax win$/)).toBeVisible();
    await wait(200);

    expect(screen.getByText(/in with a tax win$/)).toHaveTextContent(
      /^This year you can still put about 2740\s€ in with a tax win$/,
    );
  });

  test('stops saying a change could not be saved once a later change to the same month is saved', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          const firstSave = heldSaves.length === 0;
          await new Promise<void>((release) => heldSaves.push(release));
          return firstSave ? res(ctx.status(500)) : res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '1250');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    userEvent.type(december, '0');
    heldSaves[0]();
    expect(await screen.findByRole('alert')).toBeVisible();
    await waitFor(() => expect(heldSaves).toHaveLength(2));
    heldSaves[1]();

    expect(await screen.findByRole('link', { name: 'Make a payment' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows the figures of a later saved change rather than a reload begun before it', async () => {
    let corrections = 0;
    let headroomRequests = 0;
    let answerLaterSave = () => {};
    const laterSaveAnswered = new Promise<void>((resolve) => {
      answerLaterSave = resolve;
    });
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.get('http://localhost/v1/third-pillar/tax-headroom', async (req, res, ctx) => {
        headroomRequests += 1;
        if (headroomRequests > 1) {
          await laterSaveAnswered;
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
        return res(ctx.json(mockThirdPillarTaxHeadroom));
      }),
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          corrections += 1;
          if (corrections === 1) {
            await new Promise<void>((release) => heldSaves.push(release));
            return res(ctx.status(500));
          }
          setTimeout(answerLaterSave, 0);
          return res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const november = screen.getByLabelText('Expected income November');
    userEvent.clear(november);
    userEvent.type(november, '3000');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');
    await new Promise((resolve) => setTimeout(resolve, 500));
    heldSaves[0]();
    expect(await screen.findByRole('link', { name: 'Make a payment' })).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(screen.getByText(/^2740\s€$/)).toBeVisible();
  });

  test('keeps the payment off until the last income change is saved', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const savedAmounts: number[] = [];
    const heldSaves: (() => void)[] = [];
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        async (req, res, ctx) => {
          savedAmounts.push((req.body as { amount: number }).amount);
          await new Promise<void>((release) => heldSaves.push(release));
          return res(ctx.json(DECEMBER_BONUS_HEADROOM));
        },
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '1250');
    await waitFor(() => expect(heldSaves).toHaveLength(1));
    userEvent.type(december, '0');
    heldSaves[0]();
    await waitFor(() => expect(heldSaves).toHaveLength(2));

    expect(screen.getByRole('button', { name: 'Make a payment' })).toBeDisabled();

    heldSaves[1]();

    expect(await screen.findByRole('link', { name: 'Make a payment' })).toBeVisible();
    expect(savedAmounts).toEqual([1250, 12500]);
  });

  test('saves the income the person expects for the whole year and shows the months it was spread over', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const yearlyIncomes = yearlyIncomeBackend(server, YEARLY_INCOME_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const yearlyIncome = screen.getByLabelText('Income this year');
    await waitFor(() => expect(yearlyIncome).toHaveFocus());
    userEvent.clear(yearlyIncome);
    userEvent.type(yearlyIncome, '33000');

    expect(await screen.findByText(/^1690\s€$/)).toBeVisible();
    expect(yearlyIncomes()).toEqual([33000]);
    expect(screen.getByText(/Your limit/)).toHaveTextContent(/^Your limit ~4950\s€$/);
    expect(screen.queryByText(/For the remaining months/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/^Add bonuses too, and income you will declare in this year's tax return/),
    ).toBeVisible();
    expect(screen.queryByText(/^We estimated the remaining months/)).not.toBeInTheDocument();
    openMonths();
    expect(screen.getByLabelText('Expected income November')).toHaveValue('4000');
    expect(screen.getByLabelText('Expected income December')).toHaveValue('4000');
  });

  test('drops a yearly income the person deletes before it is saved', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const yearlyIncomes = yearlyIncomeBackend(server, YEARLY_INCOME_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const yearlyIncome = screen.getByLabelText('Income this year');
    userEvent.clear(yearlyIncome);
    userEvent.type(yearlyIncome, '35000{backspace}');
    userEvent.tab();

    expect(yearlyIncome).toHaveValue('30000');
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(yearlyIncomes()).toEqual([]);
    expect(screen.getByRole('link', { name: 'Make a payment' })).toBeVisible();
  });

  test('shows the new yearly total once the field it was typed next to loses focus', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    expectedIncomeCorrectionBackend(server, DECEMBER_BONUS_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    const december = screen.getByLabelText('Expected income December');
    userEvent.clear(december);
    userEvent.type(december, '12500');
    const yearlyIncome = screen.getByLabelText('Income this year');
    userEvent.click(yearlyIncome);

    expect(await screen.findByText(/^2740\s€$/)).toBeVisible();
    userEvent.tab();

    expect(yearlyIncome).toHaveValue('40000');
  });

  test('stops saying the income is a guess from last year once the person enters their own', async () => {
    thirdPillarTaxHeadroomBackend(server, JANUARY_HEADROOM);
    yearlyIncomeBackend(server, {
      ...JANUARY_HEADROOM,
      expectedIncome: JANUARY_HEADROOM.expectedIncome.map((month) => ({
        ...month,
        amount: 5000,
        source: 'CORRECTED' as const,
      })),
    });

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const yearlyIncome = screen.getByLabelText('Income this year');
    userEvent.clear(yearlyIncome);
    userEvent.type(yearlyIncome, '60000');

    expect(
      await screen.findByRole('heading', {
        name: /^This year you can pay about this much more into your III\spillar with a tax win$/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/We assumed/)).not.toBeInTheDocument();
  });

  test('ignores leading zeros and a yearly income no month could hold', async () => {
    thirdPillarTaxHeadroomBackend(server, NO_DATA_HEADROOM);
    const yearlyIncomes = yearlyIncomeBackend(server, NO_DATA_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    const yearlyIncome = await screen.findByLabelText('Income this year');
    userEvent.type(yearlyIncome, '30000');
    expect(yearlyIncome).toHaveValue('30000');
    await waitFor(() => expect(yearlyIncomes()).toEqual([30000]));

    userEvent.clear(yearlyIncome);
    userEvent.type(yearlyIncome, '1200001');
    userEvent.tab();
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(yearlyIncomes()).toEqual([30000]);
  });

  test('waits with the yearly income until it is at least the income already declared', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    const yearlyIncomes = yearlyIncomeBackend(server, YEARLY_INCOME_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const yearlyIncome = screen.getByLabelText('Income this year');
    userEvent.clear(yearlyIncome);
    userEvent.type(yearlyIncome, '20000');
    userEvent.tab();

    expect(yearlyIncome).toHaveValue('30000');
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(yearlyIncomes()).toEqual([]);
  });

  test('says when the expected income for a month cannot be saved', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);
    server.use(
      rest.put(
        'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
        (req, res, ctx) => res(ctx.status(500)),
      ),
    );

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    openMonths();
    userEvent.type(screen.getByLabelText('Expected income December'), '0');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^We could not save the change\. Please try again\.$/,
    );
    expect(screen.getByText(/^1240\s€$/)).toBeVisible();
  });

  test('estimates the year from the income of last year in January and suggests a monthly payment', async () => {
    thirdPillarTaxHeadroomBackend(server, JANUARY_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(
      await screen.findByRole('heading', {
        name: /^If you earn as much as last year, you can pay about this much into your III\spillar with a tax win this year$/,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^4500\s€$/)[0]).toBeVisible();
    expect(screen.getByText(/We assumed/)).toHaveTextContent(
      /^We assumed last year's income: an average of 2500\s€ a month\./,
    );
    expect(screen.getByLabelText('Income this year')).toHaveValue('30000');
    openMonths();
    expect(screen.getByLabelText('Expected income December')).toHaveValue('4700');

    userEvent.click(
      screen.getByRole('link', { name: /^Set up a recurring payment of 375\s€ a month$/ }),
    );

    expect(history.location.pathname).toBe('/3rd-pillar-payment');
    expect((await recurringAmountInput()).value).toBe('375');
  });

  test('says there is no tax win when the income is below the tax-free amount', async () => {
    thirdPillarTaxHeadroomBackend(server, NO_TAX_WIN_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(
      await screen.findByRole('heading', {
        name: /^Your income this year gives no III\spillar tax win$/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Make a payment' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Your limit/)).not.toBeInTheDocument();
  });

  test('asks for the expected income when no income was found for this year or last year', async () => {
    thirdPillarTaxHeadroomBackend(server, NO_DATA_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(
      await screen.findByRole('heading', {
        name: /^We found no income for you this year or last year$/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Income this year')).toBeVisible();
    expect(
      screen.getByText(/^Enter how much you expect to earn this year in total\./),
    ).toBeVisible();
    expect(screen.queryByText(/We assumed/)).not.toBeInTheDocument();
  });

  test('says there is no tax win once the person without tax data enters an income below the tax-free amount', async () => {
    thirdPillarTaxHeadroomBackend(server, NO_DATA_HEADROOM);
    const yearlyIncomes = yearlyIncomeBackend(server, {
      ...NO_DATA_HEADROOM,
      expectedIncome: NO_DATA_HEADROOM.expectedIncome.map((month) => ({
        ...month,
        amount: 400,
        source: 'CORRECTED' as const,
      })),
    });

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.type(await screen.findByLabelText('Income this year'), '4800');

    expect(
      await screen.findByRole('heading', {
        name: /^Your income this year gives no III\spillar tax win$/,
      }),
    ).toBeInTheDocument();
    expect(yearlyIncomes()).toEqual([4800]);
  });

  test('opens the payment with the remaining amount filled in', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom/result');

    userEvent.click(await screen.findByRole('link', { name: 'Make a payment' }));

    expect(history.location.pathname).toBe('/3rd-pillar-payment');
    expect((await amountInput()).value).toBe('1240');
  });

  test('goes straight to the result when the tax data is already there', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-tax-headroom');

    expect(await screen.findByRole('heading', { name: ESTIMATE_TITLE })).toBeInTheDocument();
    expect(history.location.pathname).toBe('/3rd-pillar-tax-headroom/result');
  });

  test('says the tax win is used up when nothing remains', async () => {
    thirdPillarTaxHeadroomBackend(server, USED_UP_HEADROOM);

    openApp('/3rd-pillar-tax-headroom/result');

    expect(
      await screen.findByRole('heading', {
        name: /^You have used up this year's III\spillar tax win$/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Make a payment' })).not.toBeInTheDocument();
  });
});

describe('III pillar payment with a known tax win headroom', () => {
  test('links to the headroom calculation while the tax data is unknown', async () => {
    openApp('/3rd-pillar-payment');

    expect(
      await screen.findByRole('link', {
        name: /^How much can I pay into my III\spillar with a tax win this year\?$/,
      }),
    ).toHaveAttribute('href', '/3rd-pillar-tax-headroom');
  });

  test('shows the remaining amount and warns about the part above it', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-payment');

    expect(await screen.findByText(/in with a tax win\./)).toHaveTextContent(
      /^This year you can still put about 1240\s€ in with a tax win\./,
    );
    expect(
      screen.getByText('The amount is an estimate and may change. This is not tax advice.'),
    ).toBeVisible();

    const input = await amountInput();
    userEvent.clear(input);
    userEvent.type(input, '1500');

    expect(screen.getByText(/of this amount gets no tax win/)).toHaveTextContent(
      /^260\s€ of this amount gets no tax win\./,
    );
    expect(screen.getByText(/in with a tax win\./)).toHaveTextContent(
      /^260\s€ of this amount gets no tax win\. This year you can still put about 1240\s€ in with a tax win\.$/,
    );
    expect(screen.getByRole('button', { name: /^Use 1240\s€$/ })).toBeVisible();
    expect(screen.queryByText(/6000/)).not.toBeInTheDocument();
  });

  test('fills in the remaining amount', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/3rd-pillar-payment');

    const remaining = await screen.findByRole('button', { name: /^Use 1240\s€$/ });
    expect(remaining).toHaveTextContent(/^1240\s€$/);
    userEvent.click(remaining);

    expect((await amountInput()).value).toBe('1240');
    expect(screen.queryByRole('button', { name: /^Use 1240\s€$/ })).not.toBeInTheDocument();
    expect(screen.getByText(/in with a tax win\./)).toHaveTextContent(
      /^This year you can still put about 1240\s€ in with a tax win\.$/,
    );
  });
  test("shows nothing above the limit for the remaining amount when this year's payments have cents", async () => {
    thirdPillarTaxHeadroomBackend(server, { ...mockThirdPillarTaxHeadroom, paid: 3260.5 });

    openApp('/3rd-pillar-payment');

    userEvent.click(await screen.findByRole('button', { name: /^Use 1240\s€$/ }));

    expect(await screen.findByRole('progressbar', { name: 'This payment' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Above the limit' })).not.toBeInTheDocument();

    const input = await amountInput();
    userEvent.clear(input);
    userEvent.type(input, '1240.5');

    expect(screen.queryByRole('progressbar', { name: 'Above the limit' })).not.toBeInTheDocument();
    expect(screen.queryByText(/gets no tax win/)).not.toBeInTheDocument();
  });
  test('puts a payment with cents wholly above the limit once nothing remains', async () => {
    thirdPillarTaxHeadroomBackend(server, USED_UP_HEADROOM);

    openApp('/3rd-pillar-payment');

    const input = await amountInput();
    userEvent.clear(input);
    userEvent.type(input, '50.75');

    expect(screen.getByRole('progressbar', { name: 'Above the limit' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'This payment' })).not.toBeInTheDocument();
  });
});

describe('account page with a known tax win headroom', () => {
  test('shows the remaining amount in the III pillar status', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/account');

    expect(await screen.findByText(/in with a tax win$/)).toHaveTextContent(
      /^This year you can still put about 1240\s€ in with a tax win$/,
    );
  });

  test('keeps the III pillar payments in the status until the person enters their expected income', async () => {
    thirdPillarTaxHeadroomBackend(server, NO_DATA_HEADROOM);

    openApp('/account');

    expect(
      await screen.findByRole('link', {
        name: /^How much can I pay into my III\spillar with a tax win this year\?$/,
      }),
    ).toHaveAttribute('href', '/3rd-pillar-tax-headroom');
    expect(screen.queryByText(/in with a tax win/)).not.toBeInTheDocument();
  });

  test('keeps the link to the calculation under the III pillar funds once the tax data is known', async () => {
    thirdPillarTaxHeadroomBackend(server, mockThirdPillarTaxHeadroom);

    openApp('/account');

    expect(
      await screen.findByRole('link', {
        name: /^How much can I pay into my III\spillar with a tax win this year\?$/,
      }),
    ).toHaveAttribute('href', '/3rd-pillar-tax-headroom');
  });

  test('links to the headroom calculation under the III pillar funds while the tax data is unknown', async () => {
    openApp('/account');

    expect(
      await screen.findByRole('link', {
        name: /^How much can I pay into my III\spillar with a tax win this year\?$/,
      }),
    ).toHaveAttribute('href', '/3rd-pillar-tax-headroom');
  });
});
