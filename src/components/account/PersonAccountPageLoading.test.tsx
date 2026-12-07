import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';
import { initializeConfiguration } from '../config/config';
import LoggedInApp from '../LoggedInApp';
import { createDefaultStore, login, renderWrapped } from '../../test/utils';
import {
  neverAnswer,
  savingsAccountStatementBackend,
  savingsFundOnboardingStatusBackend,
  transactionsBackend,
  userBackend,
  useTestBackends,
} from '../../test/backend';
import { capitalRowsResponse } from '../../test/backend-responses';
import { additionalSavingsFund } from './statusBox/fixtures';
import { contribution } from './TransactionSection/fixtures';

const server = setupServer();
let history: History;

function initializeComponent() {
  history = createMemoryHistory();
  const store = createDefaultStore(history as any);
  login(store);

  renderWrapped(<Route path="" component={LoggedInApp} />, history as any, store);
}

function openAccountPage() {
  initializeComponent();
  history.push('/account');
}

function holdBackend(path: string) {
  server.use(rest.get(`http://localhost${path}`, neverAnswer));
}

const findPortfolioStatements = () => screen.findByText('Swedbank PIK');
const findSavingsFundStatement = () =>
  screen.findByRole('heading', { name: 'Additional Investment Fund' });
const summaryRow = () => screen.queryByRole('cell', { name: /^II\spillar$/ });
const findSummaryRow = () => screen.findByRole('cell', { name: /^II\spillar$/ });
const memberCapitalSummaryRow = () => screen.queryByRole('cell', { name: /^Member capital$/ });

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  initializeConfiguration();
  useTestBackends(server);
  savingsAccountStatementBackend(server);
});

describe('while the pension fund balances are on their way', () => {
  beforeEach(() => {
    holdBackend('/v1/pension-account-statement');
    openAccountPage();
  });

  test('shows a shimmer instead of an asset summary that reads zero', async () => {
    expect(await screen.findByText('Hi, John Doe')).toBeInTheDocument();
    expect(await screen.findByTestId('account-summary-loader')).toBeInTheDocument();
    expect(summaryRow()).not.toBeInTheDocument();
  });

  test('keeps the place of the portfolio details under their heading', async () => {
    expect(
      await screen.findByRole('heading', { name: 'Your portfolio details' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('portfolio-loader')).toBeInTheDocument();
  });
});

describe('while the pension fund balances of an additional savings fund holder are on their way', () => {
  beforeEach(() => {
    savingsAccountStatementBackend(server, additionalSavingsFund);
    holdBackend('/v1/pension-account-statement');
    openAccountPage();
  });

  test('shows the additional savings fund statement without waiting for them', async () => {
    expect(await findSavingsFundStatement()).toBeInTheDocument();
    expect(screen.getByTestId('portfolio-loader')).toBeInTheDocument();
  });
});

describe('while the member capital is on its way', () => {
  beforeEach(() => {
    holdBackend('/v1/me/capital');
    openAccountPage();
  });

  test('shows a shimmer instead of an asset summary without the member capital', async () => {
    expect(await findPortfolioStatements()).toBeInTheDocument();
    expect(screen.getByTestId('account-summary-loader')).toBeInTheDocument();
    expect(summaryRow()).not.toBeInTheDocument();
  });

  test('keeps the place of the member capital table under its heading', async () => {
    expect(await findPortfolioStatements()).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Member capital' })).toBeInTheDocument();
    expect(screen.getByTestId('member-capital-loader')).toBeInTheDocument();
  });
});

describe('while the additional savings fund balance is on its way', () => {
  beforeEach(() => {
    holdBackend('/v1/savings-account-statement');
    openAccountPage();
  });

  test('shows a shimmer instead of an asset summary that may lack the fund', async () => {
    expect(await screen.findByText('Hi, John Doe')).toBeInTheDocument();
    expect(await screen.findByTestId('account-summary-loader')).toBeInTheDocument();
    expect(summaryRow()).not.toBeInTheDocument();
  });

  test('shows the II and III pillar statements without waiting for it', async () => {
    expect(await findPortfolioStatements()).toBeInTheDocument();
  });

  test('keeps no place for a fund the person has not joined', async () => {
    expect(await findPortfolioStatements()).toBeInTheDocument();
    expect(screen.queryByTestId('savings-fund-statement-loader')).not.toBeInTheDocument();
  });
});

describe('while the additional savings fund balance of a fund holder is on its way', () => {
  beforeEach(() => {
    savingsFundOnboardingStatusBackend(server, 'COMPLETED');
    holdBackend('/v1/savings-account-statement');
    openAccountPage();
  });

  test('keeps the place of the fund statement', async () => {
    expect(await screen.findByTestId('savings-fund-statement-loader')).toBeInTheDocument();
  });
});

describe('while the latest transactions are on their way', () => {
  beforeEach(() => {
    holdBackend('/v1/transactions');
    openAccountPage();
  });

  test('keeps the place of the transactions', async () => {
    expect(await screen.findByTestId('transactions-loader')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Your latest transactions' }),
    ).not.toBeInTheDocument();
  });
});

describe('once everything has arrived', () => {
  test('asks for the member capital once', async () => {
    let capitalRequests = 0;
    server.use(
      rest.get('http://localhost/v1/me/capital', (req, res, ctx) => {
        capitalRequests += 1;
        return res(ctx.json(capitalRowsResponse));
      }),
    );
    openAccountPage();

    expect(await findSummaryRow()).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId('member-capital-loader')).not.toBeInTheDocument(),
    );
    expect(capitalRequests).toBe(1);
  });

  test('sums up the member capital of a member', async () => {
    openAccountPage();

    expect(await findSummaryRow()).toBeInTheDocument();
    expect(memberCapitalSummaryRow()).toBeInTheDocument();
  });

  test('sums up no member capital for someone who is not a member', async () => {
    userBackend(server, { memberNumber: null });
    openAccountPage();

    expect(await findSummaryRow()).toBeInTheDocument();
    expect(memberCapitalSummaryRow()).not.toBeInTheDocument();
  });

  test('titles the latest transactions', async () => {
    transactionsBackend(server, [contribution]);
    openAccountPage();

    expect(
      await screen.findByRole('heading', { name: 'Your latest transactions' }),
    ).toBeInTheDocument();
  });

  test('leaves no shimmer behind', async () => {
    openAccountPage();

    expect(await findSummaryRow()).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId(/loader$/)).not.toBeInTheDocument());
  });
});
