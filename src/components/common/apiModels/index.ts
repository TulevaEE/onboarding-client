import { PaymentRate } from '../../flows/secondPillarPaymentRate/types';

export type Application =
  | TransferApplication
  | StopContributionsApplication
  | ResumeContributionsApplication
  | EarlyWithdrawalApplication
  | WithdrawalApplication
  | PaymentApplication
  | SavingsFundPaymentApplication
  | SavingsFundWithdrawalApplication
  | PaymentRateApplication
  | FundPensionOpeningApplication
  | PartialWithdrawalApplication
  | ThirdPillarWithdrawalApplication
  | RejoinApplication;

export type PaymentRateApplication = BaseApplication<
  'PAYMENT_RATE',
  {
    paymentRate: number;
    cancellationDeadline: string;
    fulfillmentDate: string;
  }
>;

export type PaymentApplication = BaseApplication<
  'PAYMENT',
  {
    amount: number;
    currency: Currency;
    targetFund: Fund;
  }
>;

export type SavingsFundPaymentApplication = BaseApplication<
  'SAVING_FUND_PAYMENT',
  {
    amount: number;
    currency: Currency;
    cancellationDeadline: string | null;
    fulfillmentDeadline: string;
    cancelledAt: string | null;
    paymentId: string;
  }
>;

export type SavingsFundWithdrawalApplication = BaseApplication<
  'SAVING_FUND_WITHDRAWAL',
  {
    id: string;
    amount: number;
    currency: Currency;
    iban: string;
    cancellationDeadline: string | null;
    fulfillmentDeadline: string;
  }
>;

export type TransferApplication = BaseApplication<
  'TRANSFER',
  {
    sourceFund: Fund;
    exchanges: {
      targetFund: Fund | null;
      targetPik: string | null;
      amount: number;
    }[];
    cancellationDeadline: string;
  }
>;

export type StopContributionsApplication = BaseApplication<
  'STOP_CONTRIBUTIONS',
  {
    stopTime: string;
    earliestResumeTime: string;
    cancellationDeadline: string;
  }
>;

export type ResumeContributionsApplication = BaseApplication<
  'RESUME_CONTRIBUTIONS',
  {
    resumeTime: string;
    cancellationDeadline: string;
  }
>;

export type EarlyWithdrawalApplication = BaseApplication<
  'EARLY_WITHDRAWAL',
  {
    depositAccountIBAN: string;
    cancellationDeadline: string;
    fulfillmentDate: string;
  }
>;

export type WithdrawalApplication = BaseApplication<
  'WITHDRAWAL',
  {
    depositAccountIBAN: string;
    cancellationDeadline: string;
    fulfillmentDate: string;
  }
>;

export type FundPensionOpeningApplication = BaseApplication<
  'FUND_PENSION_OPENING' | 'FUND_PENSION_OPENING_THIRD_PILLAR',
  {
    depositAccountIBAN: string;
    cancellationDeadline: string;
    fulfillmentDate: string;
    fundPensionDetails: {
      durationYears: number | 0;
      paymentsPerYear: 1 | 4 | 12;
    };
  }
>;

export type PartialWithdrawalApplication = BaseApplication<
  'PARTIAL_WITHDRAWAL',
  {
    depositAccountIBAN: string;
    cancellationDeadline: string;
    fulfillmentDate: string;
  }
>;

export type ThirdPillarWithdrawalApplication = BaseApplication<
  'WITHDRAWAL_THIRD_PILLAR',
  {
    depositAccountIBAN: string;
    cancellationDeadline: null;
    fulfillmentDate: string;
  }
>;

export type RejoinApplication = BaseApplication<
  'REJOIN',
  {
    cancellationDeadline: string;
    fulfillmentDate: string;
  }
>;

export type SavingsFundPaymentCancellationCommand = {
  paymentId: string;
};

export type ApplicationType =
  | 'TRANSFER'
  | 'STOP_CONTRIBUTIONS'
  | 'RESUME_CONTRIBUTIONS'
  | 'EARLY_WITHDRAWAL'
  | 'WITHDRAWAL'
  | 'PAYMENT'
  | 'SAVING_FUND_PAYMENT'
  | 'SAVING_FUND_WITHDRAWAL'
  | 'PAYMENT_RATE'
  | 'FUND_PENSION_OPENING'
  | 'FUND_PENSION_OPENING_THIRD_PILLAR'
  | 'PARTIAL_WITHDRAWAL'
  | 'WITHDRAWAL_THIRD_PILLAR'
  | 'REJOIN';

export type ApplicationStatus = 'PENDING' | 'COMPLETE' | 'FAILED';

export interface BaseApplication<Type extends ApplicationType, Details> {
  id: number;
  status: ApplicationStatus;
  creationTime: string;

  type: Type;
  details: Details;
}

export interface Fund {
  isin: string;
  name: string;
  nav: number | null;
  pillar: Pillar | null;
  managementFeeRate: number;
  ongoingChargesFigure: number;
  fundManager: FundManager;
  status: FundStatus;
  inceptionDate: string;
  volume?: number | null;
}

export interface NavValue {
  date: string;
  value: number;
}

export interface FundNavHistory {
  isin: string;
  nav: NavValue[];
}

export interface WorldMarketReturn {
  years: number;
  annualizedReturn: number;
  fromDate: string;
  toDate: string;
  composite: boolean;
}

export interface WorldMarketReturns {
  returns: WorldMarketReturn[];
}

export type Pillar = 2 | 3;

export type SavingsFundOnboardingStatus = {
  status: null | 'COMPLETED' | 'REJECTED' | 'PENDING';
};

export type FundStatus =
  'ACTIVE' | 'LIQUIDATED' | 'SUSPENDED' | 'CONTRIBUTIONS_FORBIDDEN' | 'PAYOUTS_FORBIDDEN';

export interface FundBalance {
  fund: Fund;
  value: number;
  unavailableValue: number;
  currency: string;
  activeContributions: boolean;
  contributions: number;
  subtractions: number;
  profit: number;
  units: number;
}

export interface SourceFund {
  fundManager: FundManager;
  activeFund: boolean;
  name: string;
  pillar: Pillar | null;
  managementFeePercent: number;
  isin: string;
  price: number;
  unavailablePrice: number;
  currency: string;
  ongoingChargesFigure: number;
  contributions: number;
  subtractions: number;
  profit: number;
  units: number;
}

export interface FundManager {
  name: string;
}

export interface CancellationMandate {
  mandateId: number;
}

export interface Mandate {
  id: number;
  pillar: Pillar;
}

interface Address {
  countryCode: string;
}

export interface MandateRequest {
  fundTransferExchanges: { amount: number; sourceFundIsin: string; targetFundIsin: string }[];
  futureContributionFundIsin: string | null;
  address: Address;
}

interface PaymentRates {
  current: PaymentRate;
  pending: PaymentRate | null;
}

export type RoleType = 'PERSON' | 'LEGAL_ENTITY';

export interface Role {
  type: RoleType;
  code: string;
  name: string;
  id?: string;
}

export interface SwitchRoleCommand {
  type: RoleType;
  code: string;
}

// An onboarding someone else opened that this user can join — today a child
// account opened by the other guardian (type PERSON), later possibly companies.
// Mirrors the Role shape; the name is register-sourced and shown verbatim in the
// account switcher, and a child's personal code travels only via router state,
// never the URL.
export interface PendingOnboarding {
  type: RoleType;
  code: string;
  name: string;
}

export interface SecondPillarContributions {
  contributing: boolean;
  restartDate: string | null;
  rejoinPossibleFrom: string | null;
}

export interface User {
  id: number;
  personalCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  memberNumber: number | null;
  memberJoinDate: string | null;
  pensionAccountNumber: string | null;
  secondPillarPikNumber: string;
  address: Address;
  secondPillarActive: boolean;
  secondPillarContributions?: SecondPillarContributions | null;
  thirdPillarActive: boolean;
  dateOfBirth: string;
  age: number;
  retirementAge: number;
  secondPillarPaymentRates: PaymentRates;
  secondPillarOpenDate: string | null;
  thirdPillarInitDate: string | null;
  contactDetailsLastUpdateDate: string | null;
  role?: Role;
}

export interface MemberLookup {
  id: number;
  memberNumber: number;
  firstName: string;
  lastName: string;
  personalCode: string;
}

export interface UserConversion {
  secondPillar: Conversion;
  thirdPillar: Conversion;
  weightedAverageFee: number;
}

export interface Amount {
  yearToDate: number;
  lastYear: number;
  total: number;
}

export interface Conversion {
  selectionComplete: boolean;
  selectionPartial: boolean;
  transfersComplete: boolean;
  transfersPartial: boolean;
  paymentComplete: boolean;
  recurringPaymentDetected?: boolean;
  pendingWithdrawal: boolean;
  contribution: Amount;
  subtraction: Amount;
  weightedAverageFee: number;
}

export interface CapitalRow {
  type: CapitalType;
  contributions: number;
  profit: number;
  value: number;
  unitCount: number;
  unitPrice: number;
  currency: Currency;
}

export interface CapitalTotal {
  unitAmount: number;
  totalValue: number;
  unitPrice: number;
}

export interface CapitalEvent {
  date: string;
  type: CapitalType;
  value: number;
  currency: Currency;
}

export type CapitalType =
  | 'CAPITAL_PAYMENT'
  | 'UNVESTED_WORK_COMPENSATION'
  | 'WORK_COMPENSATION'
  | 'MEMBERSHIP_BONUS'
  | 'CAPITAL_ACQUIRED';

export interface ConnectedApp {
  id: string;
  clientName: string;
  scopes: string[];
  connectedAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
}

export interface AmlCheck {
  type: string;
  success: boolean;
}

export interface ErrorResponse {
  body: { errors: [{ code: string }] };
}

export interface Token {
  accessToken: string;
  refreshToken: string;
}

export type LoginMethod = 'MOBILE_ID' | 'SMART_ID' | 'ID_CARD' | 'PARTNER';
export type SigningMethod = 'MOBILE_ID' | 'SMART_ID' | 'ID_CARD';
export interface AuthenticationPrincipal extends Token {
  loginMethod: LoginMethod;
  signingMethod: SigningMethod;
}

export interface MobileSignatureResponse {
  challengeCode: string | null; // Can be null during first request of Smart-ID
}

export type SignatureStatus = 'SIGNATURE' | 'OUTSTANDING_TRANSACTION';

export interface MobileSignatureStatusResponse {
  statusCode: SignatureStatus;
  challengeCode: string;
}

export interface IdCardSignatureResponse {
  hash: string;
  hashFunction: string;
}

export interface IdCardSignatureStatusResponse {
  statusCode: SignatureStatus;
}

export interface Payment {
  type: PaymentType;
  paymentChannel?: PaymentChannel;
  recipientPersonalCode: string;
  amount?: number;
  currency?: Currency;
}

export type Currency = 'EUR';

export type PaymentType =
  'SINGLE' | 'RECURRING' | 'EMPLOYER' | 'GIFT' | 'MEMBER_FEE' | 'SAVINGS' | 'SAVINGS_RECURRING';

export type PaymentChannel =
  | 'SWEDBANK'
  | 'LHV'
  | 'SEB'
  | 'LUMINOR'
  | 'COOP'
  | 'CITADELE'
  | 'REVOLUT'
  | 'WISE'
  | 'N26'
  | 'BIGBANK'
  | 'COOP_WEB'
  | 'PARTNER'
  | 'TULUNDUSUHISTU';

export type SmartIdLoginFlow = 'DEVICE_LINK' | 'NOTIFICATION';

export interface SmartIdLoginStart {
  flow: SmartIdLoginFlow;
  web2AppLink: string | null;
  verificationCode: string | null;
  authenticationHash: string;
}

export interface RememberedMobileIdPerson {
  firstName: string;
}

export interface RememberedSmartIdAccount {
  firstName: string;
  lastName: string;
}

export interface SmartIdQrCode {
  deviceLink: string;
}

export interface SmartIdLoginCallback {
  value: string;
  sessionSecretDigest: string;
  userChallengeVerifier: string;
}

export type PortfolioGroup = 'SAVINGS_FUND' | 'SECOND_PILLAR' | 'THIRD_PILLAR';

/** Value fields are null when a holding in the group has no published price yet. */
export interface PortfolioGroupSummary {
  group: PortfolioGroup;
  startValue: number | null;
  endValue: number | null;
  contributions: number;
  withdrawals: number;
  gain: number | null;
  gainPercentage: number | null;
  annualReturnRate: number | null;
}

/** A group is null on days it is held but has no published price yet. */
export interface PortfolioValuePoint {
  date: string;
  values: Partial<Record<PortfolioGroup, number | null>>;
}

export interface Portfolio {
  from: string;
  to: string;
  groups: PortfolioGroupSummary[];
  series: PortfolioValuePoint[];
}

export type CostBasisMethod = 'FIFO' | 'WEIGHTED_AVERAGE';

export interface RealisedGain {
  time: string;
  units: number;
  acquisitionCost: number;
  proceeds: number;
  gain: number;
}

export interface InvestmentAccountGains {
  totalGain: number | null;
}

export interface SavingsFundTaxReport {
  year: number;
  method: CostBasisMethod;
  totalGain: number;
  redemptions: RealisedGain[];
  investmentAccount: InvestmentAccountGains | null;
}

export interface InvestmentAccount {
  iban: string | null;
}

export interface Transaction {
  id: string;
  amount: number;
  currency: Currency;
  time: string;
  navDate: string;
  priceCalculationDate: string | null;
  applicationTime: string | null;
  counterpartyIban: string | null;
  isin: string;
  type: TransactionType;
  units: number;
  nav: number | null;
  acquisitionCost?: number;
  remitterName?: string | null;
  paidFromOwnAccount?: boolean | null;
}

export interface ReceivedGift {
  receivedAt: string;
  amount: number;
  // A bank may take hours to send the payer's name, and some never send it.
  giverName: string | null;
  message: string | null;
  confirmed: boolean;
}

export type TransactionType =
  | 'CONTRIBUTION_CASH'
  | 'CONTRIBUTION_CASH_WORKPLACE'
  | 'CONTRIBUTION'
  | 'SUBTRACTION'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT';
export interface BaseContribution {
  time: string;
  sender: string;
  amount: number;
  currency: Currency;
  pillar: Pillar;
}

export interface SecondPillarContribution extends BaseContribution {
  pillar: 2;
  additionalParentalBenefit: number;
  employeeWithheldPortion: number;
  socialTaxPortion: number;
  interest: number;
}

export interface ThirdPillarContribution extends BaseContribution {
  pillar: 3;
}

export type Contribution = SecondPillarContribution | ThirdPillarContribution;

export type RejoinDecision =
  'PERMITTED' | 'REFUSED_BY_PENSIONIKESKUS' | 'CONTRIBUTIONS_CANNOT_RESTART';

export interface RejoinPermission {
  permitted: boolean;
  decision: RejoinDecision;
}

export interface SecondPillarAssets {
  pikFlag: boolean;
  balance: number;
  employeeWithheldPortion: number;
  socialTaxPortion: number;
  additionalParentalBenefit: number;
  interest: number;
  compensation: number;
  insurance: number;
  corrections: number;
  inheritance: number;
  withdrawals: number;
  // Optional — older backends (prod) don't set it yet. The component falls
  // back to 0 so the growth calculation keeps working during rollout.
  transferredToPik?: number;
}

export interface MandateDeadlines {
  transferMandateFulfillmentDate: string;
  periodEnding: string;
  withdrawalFulfillmentDate: string;
  withdrawalLatestFulfillmentDate: string;
  earlyWithdrawalFulfillmentDate: string;
  transferMandateCancellationDeadline: string;
  withdrawalCancellationDeadline: string;
  earlyWithdrawalCancellationDeadline: string;
  paymentRateDeadline: string;
  paymentRateFulfillmentDate: string;
  secondPillarContributionEndDate: string;
  secondPillarRejoinDeadline: string;
  secondPillarRejoinContributionStartDate: string;
  thirdPillarPaymentDeadline: string;
}

export interface RedirectLink {
  type: 'REDIRECT';
  url: string;
}

export interface PrefilledLink {
  type: 'PREFILLED';
  url?: string;
  recipientName: string;
  recipientIban: string;
  description: string;
  amount: string;
}

export type PaymentLink = RedirectLink | PrefilledLink;

export type MemberCapitalListingType = 'BUY' | 'SELL';

export type MemberCapitalListingCreationRequest = {
  type: MemberCapitalListingType;
  bookValue: number;
  totalPrice: number;
  currency: Currency;
  expiryDate: string;
};

export type CreateMemberCapitalListingDto = {
  type: MemberCapitalListingType;
  bookValue: number;
  totalPrice: number;
  currency: Currency;
  expiryTime: string;
};

export type MemberCapitalListing = {
  id: number;
  type: MemberCapitalListingType;
  bookValue: number;
  totalPrice: number;
  currency: Currency;
  expiryTime: string;
  createdTime: string;
  isOwnListing: boolean;
  language: 'et' | 'en';
};

export type ContactListingOwnerDto = {
  id: number;
  addPersonalCode: boolean;
  addPhoneNumber: boolean;
};

export type ContactListingOwnerResponse = {
  id: number;
  status: string;
};

export type ServiceStatus = {
  epis: 'HEALTHY' | 'DEGRADED';
};
