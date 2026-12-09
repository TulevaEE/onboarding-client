import { MockModeConfiguration } from './types';

const leaverAccountPage: Partial<MockModeConfiguration> = {
  conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
  sourceFunds: 'ONLY_THIRD_PILLAR',
  savingsFundOnboardingStatus: 'NOT_STARTED',
  savingsFundBalance: 'NO_ACCOUNT',
};

const rejoinRefused: Partial<MockModeConfiguration> = {
  ...leaverAccountPage,
  funds: 'WITHOUT_SAVINGS_FUND',
  mandateDeadlines: 'NOVEMBER_2026_BEFORE_DEADLINE',
  pendingApplications: 'NONE',
};

// A leaver the register lets back in, with everything the rejoin page reads mocked so it
// renders without a backend: rejoin permitted, no application on file yet, the fund list to
// choose from and the November filing window. Only user and sourceFunds vary between the two
// sign scenarios below.
const rejoinSign: Partial<MockModeConfiguration> = {
  user: 'LEFT_SECOND_PILLAR_PAYMENT_RATE_2',
  rejoinPermission: 'PERMITTED',
  pendingApplications: 'NONE',
  funds: 'WITH_ALL_SECOND_PILLAR_FUNDS',
  mandateDeadlines: 'NOVEMBER_2026_BEFORE_DEADLINE',
};

export const mockScenarios: Record<string, Partial<MockModeConfiguration>> = {
  SECOND_PILLAR_FUNDS: {
    user: 'PAYMENT_RATE_2',
    conversion: 'INCOMPLETE',
    sourceFunds: 'BOTH_PILLARS_SECOND_IN_HIGH_FEE_FUND',
    funds: 'WITH_ALL_SECOND_PILLAR_FUNDS',
    secondPillarNavHistories: 'YEARLY_TO_JULY_2026',
    worldMarketReturns: 'JULY_2026',
    mandateDeadlines: 'NOVEMBER_2026_BEFORE_DEADLINE',
  },
  // One saver climbing the conversion ladder, one rung at a time: II pillar to Tuleva,
  // II rate to 6%, III pillar to Tuleva, savings fund on top. Only the rung being
  // climbed changes between scenarios, so the money and the chart stay comparable and
  // the checkmarks are the only thing moving. Not tied to one page: the account status
  // box and the millionaire calculator both read this same state. Throughout, the gross
  // salary is 2000 €, where the III pillar tax ceiling is 300 € a month.
  LADDER_0_NOTHING_DONE: {
    user: 'PAYMENT_RATE_2',
    conversion: 'INCOMPLETE',
    contributions: 'SECOND_PILLAR_ONLY',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  LADDER_1_SECOND_PILLAR_AT_TULEVA: {
    user: 'PAYMENT_RATE_2',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
    contributions: 'SECOND_PILLAR_ONLY',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  LADDER_2_SECOND_PILLAR_RATE_MAXED: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
    contributions: 'SECOND_PILLAR_ONLY',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  LADDER_3_THIRD_PILLAR_AT_TULEVA: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // Saving in the fund, but as a lump sum: green, and still nudged into a standing order.
  LADDER_4_SAVING_IN_SAVINGS_FUND: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'COMPLETED',
    savingsFundBalance: 'WITH_BALANCE',
  },

  // Rungs where the state is subtler than done/not done, and the call to action changes.

  // A raise to 6% already requested: counts as done, the money just hasn't moved yet.
  SECOND_PILLAR_RATE_RAISE_PENDING: {
    user: 'PAYMENT_RATE_2_TO_6',
    pendingApplications: 'SECOND_PILLAR_PAYMENT_RATE_RAISE_TO_6',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
    contributions: 'SECOND_PILLAR_ONLY',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // Never joined the II pillar: no open date, so they can still open one with a fund
  // choice and keep both II steps.
  NEVER_JOINED_SECOND_PILLAR: {
    user: 'THIRD_NO_SECOND_PILLAR',
    conversion: 'INCOMPLETE',
    contributions: 'NONE',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // Left the funded II pillar: the way back in replaces both II steps.
  LEFT_SECOND_PILLAR: {
    user: 'LEFT_SECOND_PILLAR',
    rejoinPermission: 'PERMITTED',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
    contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // III pillar at Tuleva, but no money into it this year: not done, still asked to pay.
  THIRD_PILLAR_NO_PAYMENT_THIS_YEAR: {
    user: 'PAYMENT_RATE_6',
    conversion: 'THIRD_PILLAR_NO_PAYMENT_THIS_YEAR',
    contributions: 'SECOND_PILLAR_ONLY',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // Paying into the III pillar, but as a lump sum: done, yet still worth a standing order.
  THIRD_PILLAR_ONE_OFF: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_ONE_OFF',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // A standing order paying less than the tax ceiling, so there is room to raise it.
  THIRD_PILLAR_MONTHLY_BELOW_TAX_CAP: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_MONTHLY_BELOW_CAP',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // Joined the savings fund but never paid in: asked for a first deposit, not a habit.
  SAVINGS_FUND_JOINED_BUT_EMPTY: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'COMPLETED',
    savingsFundBalance: 'ZERO_BALANCE',
  },
  // Past retirement age: no projection to show, so the chart gives way to a notice. No
  // savings fund either, so the inputs stay the plain pension ones.
  PAST_RETIREMENT_AGE: {
    user: 'PAST_RETIREMENT_AGE',
    conversion: 'COMPLETE_ALL_PILLARS',
    contributions: 'THIRD_PILLAR_MONTHLY_MAXED',
    sourceFunds: 'BOTH_PILLARS',
    savingsFundOnboardingStatus: 'NOT_STARTED',
    savingsFundBalance: 'NO_ACCOUNT',
  },
  // The III pillar flow's last step (/3rd-pillar-flow/success). The green notice on top
  // only has two states — a plain new application ("Sissemakse tehtud") or one that also
  // moves old units over ("Avaldus esitatud") — while the II pillar nudge under it has
  // six. One scenario per nudge, so every variant of that screen can be seen without
  // submitting anything.

  // II pillar elsewhere in an expensive fund: the fee comparison chart. Most common state
  // for someone who has just joined the III pillar.
  THIRD_PILLAR_SUCCESS_TRANSFER_HIGH_FEE: {
    user: 'PAYMENT_RATE_2',
    conversion: 'INCOMPLETE',
    pendingApplications: 'NONE',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // II pillar elsewhere but cheap: no chart to make, so the plain transfer suggestion.
  THIRD_PILLAR_SUCCESS_TRANSFER_LOW_FEE: {
    user: 'PAYMENT_RATE_2',
    conversion: 'LOW_FEES_NOT_TULEVA',
    pendingApplications: 'NONE',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // II pillar already at Tuleva, rate still 2%: raise the contribution instead.
  THIRD_PILLAR_SUCCESS_INCREASE_PAYMENT_RATE: {
    user: 'PAYMENT_RATE_2',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
    pendingApplications: 'NONE',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // Everything moved and the rate maxed, but not a member yet.
  THIRD_PILLAR_SUCCESS_MEMBERSHIP: {
    user: 'PAYMENT_RATE_6_NON_MEMBER',
    conversion: 'COMPLETE_ALL_PILLARS',
    pendingApplications: 'NONE',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // Nothing left to fix in the II pillar: nudged towards a standing order.
  THIRD_PILLAR_SUCCESS_RECURRING_PAYMENT: {
    user: 'PAYMENT_RATE_6',
    conversion: 'COMPLETE_ALL_PILLARS',
    pendingApplications: 'NONE',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // II pillar application already in: a notice, no call to action.
  THIRD_PILLAR_SUCCESS_SECOND_PILLAR_PENDING: {
    user: 'PAYMENT_RATE_2',
    conversion: 'INCOMPLETE',
    pendingApplications: 'SECOND_PILLAR_TRANSFER',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // No II pillar at all: no nudge, so the "Minu konto" button is the only way onwards.
  THIRD_PILLAR_SUCCESS_NO_NUDGE: {
    user: 'THIRD_NO_SECOND_PILLAR',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
    pendingApplications: 'NONE',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    funds: 'WITHOUT_SAVINGS_FUND',
  },
  // The application also moves old III pillar units over: the header changes to
  // "Avaldus esitatud" and the money-arrived sentence gives way to the units one.
  THIRD_PILLAR_SUCCESS_TRANSFER_IN: {
    user: 'PAYMENT_RATE_2',
    conversion: 'INCOMPLETE',
    pendingApplications: 'THIRD_PILLAR_TRANSFER',
    sourceFunds: 'BOTH_PILLARS',
    funds: 'WITHOUT_SAVINGS_FUND',
  },

  // The II pillar rejoin page (/2nd-pillar-rejoin) as most leavers see it: 2% on file and
  // the fund elsewhere, so they are asked both and sign three applications. Sign still
  // goes to the real backend, where Pensionikeskus refuses anyone already contributing.
  SECOND_PILLAR_REJOIN_RATE_AND_FUND: {
    ...rejoinSign,
    sourceFunds: 'ONLY_THIRD_PILLAR',
  },
  // A leaver whose fund is still the Tuleva stock fund: keeping it files no fund selection,
  // so there are no fund terms to confirm.
  SECOND_PILLAR_REJOIN_RATE_ONLY: {
    ...rejoinSign,
    sourceFunds: 'BOTH_PILLARS',
  },
  // The account page (/account) of a leaver who has not filed to rejoin, as the register reports
  // most of them: the fund choice is on record, so the II pillar still reads as active. The row
  // says they are not saving and offers the way back in, instead of fees and the rate.
  SECOND_PILLAR_NOT_CONTRIBUTING: {
    ...leaverAccountPage,
    user: 'LEFT_SECOND_PILLAR_FUND_ON_RECORD',
    pendingApplications: 'NONE',
    rejoinPermission: 'PERMITTED',
  },
  // A leaver whose contributions ended in 2023, so within five years: the row says the day they
  // can rejoin from and offers no way back in yet.
  SECOND_PILLAR_NOT_CONTRIBUTING_REJOIN_NOT_YET_PERMITTED: {
    ...leaverAccountPage,
    user: 'LEFT_SECOND_PILLAR_FUND_ON_RECORD_IN_2023',
    pendingApplications: 'NONE',
    rejoinPermission: 'NOT_PERMITTED',
  },
  // A leaver whose contributions cannot restart: no withdrawal or stop application on record, or a
  // fund pension, pension contract or lump sum. The row and the rejoin page say why.
  SECOND_PILLAR_REJOIN_CANNOT_RESTART: {
    ...rejoinRefused,
    user: 'LEFT_SECOND_PILLAR_FUND_ON_RECORD',
    rejoinPermission: 'CANNOT_RESTART',
  },
  // A leaver within five years: the rejoin page says the day they can rejoin from.
  SECOND_PILLAR_REJOIN_NOT_YET_PERMITTED: {
    ...rejoinRefused,
    user: 'LEFT_SECOND_PILLAR_FUND_ON_RECORD_IN_2023',
    rejoinPermission: 'NOT_PERMITTED',
    completedApplications: 'SECOND_PILLAR_WITHDRAWAL_FEBRUARY_2023',
  },
  // Someone still contributing who opens the rejoin page, as from the landing page.
  SECOND_PILLAR_REJOIN_ALREADY_CONTRIBUTING: {
    ...rejoinRefused,
    user: 'SECOND_PILLAR_CONTRIBUTING',
    rejoinPermission: 'PERMITTED',
  },
  // The account page (/account) of a leaver who has filed to rejoin: the II pillar row says
  // when contributions start, and the pending application can still be cancelled. The rejoin
  // page (/2nd-pillar-rejoin) shows that application instead of a new one to sign.
  SECOND_PILLAR_REJOIN_PENDING: {
    ...leaverAccountPage,
    user: 'LEFT_SECOND_PILLAR_PAYMENT_RATE_2',
    pendingApplications: 'SECOND_PILLAR_REJOIN',
  },
  MINOR_SELF_VIEW: {
    user: 'MINOR',
    roles: 'MINOR_ONLY',
    funds: 'WITH_SAVINGS_FUND',
    savingsFundBalance: 'MINOR',
    sourceFunds: 'MINOR_THIRD_PILLAR',
    transactions: 'MINOR_SAVINGS_FUND',
    myGifts: 'MINOR',
  },

  WITHDRAWALS_PENSIONER_60_ALL_PILLARS: {
    withdrawalsEligibility: 'ALL_PILLARS_60',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_THIRD_PILLAR_UNDER_5_YEARS_61: {
    withdrawalsEligibility: 'THIRD_PILLAR_UNDER_5_YEARS_61',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_UNDER_60_JOINED_AFTER_2021: {
    withdrawalsEligibility: 'UNDER_55',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_UNDER_55_JOINED_BEFORE_2021: {
    withdrawalsEligibility: 'UNDER_55_JOINED_BEFORE_2021',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_ONLY_THIRD_PILLAR_JOINED_BEFORE_2021: {
    withdrawalsEligibility: 'UNDER_55_JOINED_BEFORE_2021',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  },
  WITHDRAWALS_AT_55_JOINED_BEFORE_2021: {
    withdrawalsEligibility: 'ONLY_THIRD_PILLAR_55',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_ONLY_SECOND_PILLAR_UNDER_60: {
    withdrawalsEligibility: 'UNDER_60_NO_THIRD_PILLAR',
    sourceFunds: 'ONLY_SECOND_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
  },
  WITHDRAWALS_ONLY_THIRD_PILLAR_AT_55_JOINED_BEFORE_2021: {
    withdrawalsEligibility: 'ONLY_THIRD_PILLAR_55',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  },
  WITHDRAWALS_ONLY_THIRD_PILLAR_UNDER_5_YEARS_61: {
    withdrawalsEligibility: 'THIRD_PILLAR_UNDER_5_YEARS_61',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  },
  WITHDRAWALS_ONLY_THIRD_PILLAR_LEFT_SECOND_60: {
    withdrawalsEligibility: 'ALL_PILLARS_60',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  },
  WITHDRAWALS_ONLY_THIRD_PILLAR_UNDER_60: {
    withdrawalsEligibility: 'UNDER_55',
    sourceFunds: 'ONLY_THIRD_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_THIRD_PILLAR',
  },
  WITHDRAWALS_ARRESTS_OR_BANKRUPTCIES_60: {
    withdrawalsEligibility: 'ALL_PILLARS_BANKRUPTCIES_ARRESTS_60',
    sourceFunds: 'BOTH_PILLARS',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ALL_PILLARS',
  },
  WITHDRAWALS_NO_THIRD_PILLAR_65: {
    withdrawalsEligibility: 'NO_THIRD_PILLAR_65',
    sourceFunds: 'ONLY_SECOND_PILLAR',
    fundPensionStatus: 'NO_FUND_PENSION',
    conversion: 'COMPLETE_ONLY_SECOND_PILLAR',
  },
};
