import config from 'react-global-configuration';
import { ActionOptions, authenticate as webEidAuthenticate } from '@web-eid/web-eid-library';
import {
  SwitchRoleCommand,
  AmlCheck,
  Application,
  CancellationMandate,
  CapitalEvent,
  CapitalRow,
  CapitalTotal,
  ContactListingOwnerDto,
  ContactListingOwnerResponse,
  Contribution,
  CreateMemberCapitalListingDto,
  Fund,
  ServiceStatus,
  FundNavHistory,
  FundBalance,
  IdCardSignatureResponse,
  IdCardSignatureStatusResponse,
  SignatureStatus,
  LoginMethod,
  Mandate,
  MandateRequest,
  MandateDeadlines,
  MemberCapitalListing,
  MemberLookup,
  MobileSignatureResponse,
  MobileSignatureStatusResponse,
  Payment,
  PaymentLink,
  PaymentType,
  PendingOnboarding,
  Role,
  SavingsFundOnboardingStatus,
  RejoinPermission,
  SecondPillarAssets,
  SigningMethod,
  RememberedMobileIdPerson,
  RememberedSmartIdAccount,
  SmartIdLoginCallback,
  SmartIdLoginFlow,
  SmartIdLoginStart,
  SmartIdQrCode,
  SourceFund,
  Token,
  Transaction,
  User,
  UserConversion,
  WorldMarketReturns,
} from './apiModels/index';
import {
  HackathonIdea,
  HackathonIdeaCommand,
  HackathonIdeas,
  HackathonRegistration,
  HackathonRegistrationCommand,
} from './apiModels/hackathon';
import { NudgeContext, NudgeDecision, PaymentRateRedirect } from './apiModels/nudge';
import { TaxDataConsent, ThirdPillarTaxHeadroom } from './apiModels/taxHeadroom';
import {
  deleteRequest,
  deleteWithAuthentication,
  downloadFileWithAuthentication,
  get,
  getWithAuthentication,
  head,
  patchWithAuthentication,
  post,
  postForm,
  postWithAuthentication,
  putWithAuthentication,
} from './http';
import { getAuthentication, isLoggedInThroughPartner } from './authenticationManager';
import {
  CreateMandateBatchDto,
  FundPensionStatus,
  MandateBatchDto,
  WithdrawalsEligibility,
} from './apiModels/withdrawals';
import { isMockModeEnabled, mockRequestInMockMode, readMockedProfile } from './requestMocker';
import { SignableEntity } from './signing/types';
import {
  CapitalTransferContract,
  CreateCapitalTransferDto,
  UpdateCapitalTransferContractDto,
} from './apiModels/capital-transfer';
import { SavingsFundWithdrawal } from './apiModels/savings-fund';
import {
  CreateInsuranceTransferFormCommand,
  InsuranceTransferForm,
} from './apiModels/insurance-transfer';
import { BusinessRegistryValidatedData } from './apiModels/company-onboarding';
import {
  ChildResponse,
  CompanyOnboardingSurveyCommand,
  CreateChildCommand,
  EligibleChild,
  KycIdentity,
  OnboardingSurveyCommand,
} from '../flows/savingsAccount/SavingsFundOnboarding/types.api';

const API_URI = '/api';

export function getEndpoint(endpoint: string): string {
  // in production, we proxy through a proxy endpoint at /proxy.
  // in development, we proxy through webpack dev server without the prefix.
  if (process.env.NODE_ENV === 'production') {
    const API_BASEPATH = config && config.get('applicationUrl') ? config.get('applicationUrl') : '';
    return `${API_BASEPATH}${API_URI}${endpoint}`;
  }
  if (process.env.NODE_ENV === 'test') {
    const API_BASEPATH = config && config.get('applicationUrl') ? config.get('applicationUrl') : '';
    return `${API_BASEPATH}${endpoint}`;
  }
  return endpoint;
}

export async function authenticateWithMobileId(
  phoneNumber: string,
  personalCode: string,
  rememberMe: boolean,
): Promise<string> {
  const { challengeCode } = await post(getEndpoint('/authenticate'), {
    ...(phoneNumber ? { phoneNumber } : {}),
    personalCode,
    type: 'MOBILE_ID',
    rememberMe,
  });
  return challengeCode;
}

export async function isMobileIdNumberRemembered(
  personalCode: string,
  signal: AbortSignal,
): Promise<boolean> {
  const { remembered } = await post(
    getEndpoint('/v1/mobile-id/login/remembered'),
    { personalCode },
    {},
    { signal },
  );
  return remembered === true;
}

export function startSmartIdLogin(
  language: string,
  flow: SmartIdLoginFlow = 'DEVICE_LINK',
  rememberMe = false,
  returnPath?: string,
): Promise<SmartIdLoginStart> {
  const deviceLinkChoices =
    flow === 'DEVICE_LINK' ? { rememberMe, ...(returnPath ? { returnPath } : {}) } : {};
  return post(getEndpoint('/v1/smart-id/login'), { flow, language, ...deviceLinkChoices });
}

const nullWhenNoContent = <T>(body: T | undefined | ''): T | null =>
  body && typeof body === 'object' ? body : null;

export async function getRememberedMobileIdPerson(): Promise<RememberedMobileIdPerson | null> {
  return nullWhenNoContent(await get(getEndpoint('/v1/mobile-id/login/remembered-person')));
}

export async function startRememberedMobileIdLogin(): Promise<string> {
  const { challengeCode } = await post(getEndpoint('/v1/mobile-id/login/remembered-person'));
  return challengeCode;
}

export async function forgetRememberedMobileIdPerson(): Promise<void> {
  await deleteRequest(getEndpoint('/v1/mobile-id/login/remembered-person'));
}

export async function getRememberedSmartIdAccount(): Promise<RememberedSmartIdAccount | null> {
  return nullWhenNoContent(await get(getEndpoint('/v1/smart-id/login/remembered-account')));
}

export async function forgetRememberedSmartIdAccount(): Promise<void> {
  await deleteRequest(getEndpoint('/v1/smart-id/login/remembered-account'));
}

export function getServiceStatus(): Promise<ServiceStatus> {
  return get(getEndpoint('/v1/status'));
}

export function getSmartIdQrCodeLink(): Promise<SmartIdQrCode> {
  return get(getEndpoint('/v1/smart-id/login/qr-code'));
}

export async function completeSmartIdCallback(
  callback: SmartIdLoginCallback,
): Promise<string | undefined> {
  const accepted = await post(getEndpoint('/v1/smart-id/login/callback'), callback);
  return accepted?.authenticationHash || undefined;
}

export async function authenticateWithIdCardWebEid(webEidOptions: ActionOptions): Promise<Token> {
  const { challengeCode } = await post(getEndpoint('/authenticate'), { type: 'ID_CARD' });
  const authToken = await webEidAuthenticate(challengeCode, webEidOptions);
  const tokens = await getTokensWithGrantType('ID_CARD', {
    authenticationHash: JSON.stringify(authToken),
  });
  if (!tokens) {
    throw new Error('Authentication failed');
  }
  return tokens;
}

export function logout(): Promise<void> {
  const request = getWithAuthentication(getEndpoint('/v1/logout'), {});
  getAuthentication().remove();
  return request;
}

export async function getTokensWithGrantType(
  grantType: LoginMethod,
  extraParameters: Record<string, string> = {},
  options: { signal?: AbortSignal } = {},
): Promise<Token | null> {
  try {
    const { access_token: accessToken, refresh_token: refreshToken } = await postForm(
      getEndpoint('/oauth/token'),
      {
        grant_type: grantType,
        client_id: 'onboarding-client',
        ...extraParameters,
      },
      {
        Authorization: 'Basic b25ib2FyZGluZy1jbGllbnQ6b25ib2FyZGluZy1jbGllbnQ=',
      },
      options,
    );

    getAuthentication().update({
      accessToken,
      refreshToken,
      loginMethod: grantType,
      signingMethod: grantType as SigningMethod,
    });
    return { accessToken, refreshToken };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (error.error !== 'AUTHENTICATION_NOT_COMPLETE') {
      throw error;
    }
    return null;
  }
}

export function getMobileIdTokens(): Promise<Token | null> {
  return getTokensWithGrantType('MOBILE_ID');
}

export function getSmartIdTokens(
  authenticationHash: string,
  options: { signal?: AbortSignal } = {},
): Promise<Token | null> {
  return getTokensWithGrantType('SMART_ID', { authenticationHash }, options);
}

export function downloadMandatePreviewWithId(entityId: string): Promise<Blob> {
  return downloadFileWithAuthentication(getEndpoint(`/v1/mandates/${entityId}/file/preview`));
}

export function createInsuranceTransferForm(
  command: CreateInsuranceTransferFormCommand,
): Promise<InsuranceTransferForm> {
  return postWithAuthentication(getEndpoint('/v1/insurance-transfer-forms'), command);
}

export function getInsuranceTransferForm(id: string): Promise<InsuranceTransferForm> {
  return getWithAuthentication(getEndpoint(`/v1/insurance-transfer-forms/${id}`));
}

export function downloadInsuranceTransferFormPreview(id: number): Promise<Blob> {
  return downloadFileWithAuthentication(getEndpoint(`/v1/insurance-transfer-forms/${id}/preview`));
}

export function downloadSignedInsuranceTransferForm(id: number): Promise<Blob> {
  return downloadFileWithAuthentication(
    getEndpoint(`/v1/insurance-transfer-forms/${id}/signed-file`),
  );
}

export function downloadMandateWithId(entityId: string): Promise<Blob> {
  return downloadFileWithAuthentication(getEndpoint(`/v1/mandates/${entityId}/file`));
}

export function getUserWithToken(): Promise<User> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me'), undefined),
    'user',
  );
}

export function getWithdrawalsEligibility(): Promise<WithdrawalsEligibility> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/withdrawals/eligibility'), undefined),
    'withdrawalsEligibility',
  );
}

export function getMemberCapitalListings(): Promise<MemberCapitalListing[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/listings'), undefined),
    'memberCapitalListings',
  );
}

export async function getMemberCapitalListingCount(): Promise<number | null> {
  const mockedListings = readMockedProfile<MemberCapitalListing[]>('memberCapitalListings');
  if (mockedListings) {
    return mockedListings.length;
  }
  const request = await head(getEndpoint('/v1/listings'));
  return Number(request.headers.get('x-total-count') ?? null);
}

export function createMemberCapitalListing(
  dto: CreateMemberCapitalListingDto,
): Promise<MemberCapitalListing> {
  return postWithAuthentication(getEndpoint('/v1/listings'), dto);
}

export function deleteMemberCapitalListing(
  listing: MemberCapitalListing,
): Promise<MemberCapitalListing> {
  return deleteWithAuthentication(getEndpoint(`/v1/listings/${listing.id}`));
}

export function contactMemberCapitalListingOwner(
  dto: ContactListingOwnerDto,
): Promise<ContactListingOwnerResponse> {
  return postWithAuthentication(getEndpoint(`/v1/listings/${dto.id}/contact`), {
    addPhoneNumber: dto.addPhoneNumber,
    addPersonalCode: dto.addPersonalCode,
  });
}

export async function previewMessageForMemberCapitalListing(
  dto: ContactListingOwnerDto,
): Promise<string> {
  return postWithAuthentication(getEndpoint(`/v1/listings/${dto.id}/preview-message`), {
    addPhoneNumber: dto.addPhoneNumber,
    addPersonalCode: dto.addPersonalCode,
  });
}

export function getFundPensionStatus(): Promise<FundPensionStatus> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/withdrawals/fund-pension-status')),
    'fundPensionStatus',
  );
}

export function getSavingsFundOnboardingStatus(): Promise<SavingsFundOnboardingStatus> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/savings/onboarding/status')),
    'savingsFundOnboardingStatus',
  );
}

export function getSavingsFundPersonOnboardingStatus(): Promise<SavingsFundOnboardingStatus> {
  return getWithAuthentication(getEndpoint('/v1/savings/onboarding/status/person'));
}

export function postSavingsFundOnboardingSurvey(command: OnboardingSurveyCommand): Promise<void> {
  return postWithAuthentication(getEndpoint('/v1/kyc/surveys'), command);
}

export function getKycIdentity(): Promise<KycIdentity> {
  return getWithAuthentication(getEndpoint('/v1/kyc/identity'));
}

export function getEligibleChildren(): Promise<EligibleChild[]> {
  return getWithAuthentication(getEndpoint('/v1/me/children'));
}

export function createChild(command: CreateChildCommand): Promise<ChildResponse> {
  return postWithAuthentication(getEndpoint('/v1/me/children'), command);
}

export function getSavingsFundCompanyOnboardingStatus(
  registryCode: string,
): Promise<SavingsFundOnboardingStatus> {
  return getWithAuthentication(
    getEndpoint(`/v1/savings/onboarding/status/legal-entity?registry-code=${registryCode}`),
  );
}

export function postSavingsFundCompanyOnboardingSurvey(
  command: CompanyOnboardingSurveyCommand,
  registryCode: string,
): Promise<void> {
  return postWithAuthentication(
    getEndpoint(`/v1/kyb/surveys?registry-code=${registryCode}`),
    command,
  );
}

export function getCompanyBusinessRegistryValidation(
  companyRegistryCode: string,
  signal?: AbortSignal,
): Promise<BusinessRegistryValidatedData> {
  return getWithAuthentication(
    getEndpoint(`/v1/kyb/surveys/initial-validation?registry-code=${companyRegistryCode}`),
    {},
    { signal },
  );
}

export function createMandateBatch(
  createMandateBatchDto: CreateMandateBatchDto,
): Promise<MandateBatchDto> {
  return postWithAuthentication(getEndpoint('/v1/mandate-batches'), createMandateBatchDto);
}

export async function getSourceFunds(fromDate?: string, toDate?: string): Promise<SourceFund[]> {
  return mockRequestInMockMode(async () => {
    const params: Record<string, string> = {
      ...(fromDate && { 'from-date': fromDate }),
      ...(toDate && { 'to-date': toDate }),
    };

    const funds = await getWithAuthentication(getEndpoint('/v1/pension-account-statement'), params);

    return funds.map(transformFundBalance);
  }, 'sourceFunds');
}

const transformFundBalance = (fundBalance: FundBalance): SourceFund => ({
  isin: fundBalance.fund.isin,
  price: fundBalance.value,
  unavailablePrice: fundBalance.unavailableValue || 0,
  activeFund: fundBalance.activeContributions,
  currency: fundBalance.currency || 'EUR',
  name: fundBalance.fund.name,
  fundManager: fundBalance.fund.fundManager,
  managementFeePercent: +(fundBalance.fund.managementFeeRate * 100).toFixed(2).replace(/0+$/, ''),
  pillar: fundBalance.fund.pillar,
  ongoingChargesFigure: fundBalance.fund.ongoingChargesFigure,
  contributions: fundBalance.contributions,
  subtractions: fundBalance.subtractions,
  profit: fundBalance.profit,
  units: fundBalance.units,
});

export function saveMandateWithAuthentication(mandate: MandateRequest): Promise<Mandate> {
  return postWithAuthentication(getEndpoint('/v1/mandates'), mandate);
}

const toSignatureStatus = (statusCode: string): SignatureStatus => {
  if (statusCode === 'SIGNATURE' || statusCode === 'OUTSTANDING_TRANSACTION') {
    return statusCode;
  }
  throw new Error(`Unexpected signature status: ${statusCode}`);
};

const getSigningBaseUrl = (entityId: string, type: SignableEntity) => {
  if (type === 'CAPITAL_TRANSFER_CONTRACT') {
    return `/v1/capital-transfer-contracts/${entityId}/signature`;
  }

  if (type === 'MANDATE_BATCH') {
    return `/v1/mandate-batches/${entityId}/signature`;
  }

  if (type === 'INSURANCE_TRANSFER_FORM') {
    return `/v1/insurance-transfer-forms/${entityId}/signature`;
  }

  if (type === 'TAX_DATA_CONSENT') {
    return `/v1/tax-data-consents/${entityId}/signature`;
  }

  return `/v1/mandates/${entityId}/signature`;
};

export async function getMobileIdSignatureChallengeCode({
  entityId,
  type = 'MANDATE',
}: {
  entityId: string;
  type?: SignableEntity;
}): Promise<string | null> {
  const path = `${getSigningBaseUrl(entityId, type)}/mobile-id`;

  const { challengeCode } = await putWithAuthentication<MobileSignatureResponse>(
    getEndpoint(path),
    undefined,
  );
  return challengeCode;
}

export async function getMobileIdSignatureStatus({
  entityId,
  type = 'MANDATE',
}: {
  entityId: string;
  type?: SignableEntity;
}): Promise<MobileSignatureStatusResponse> {
  const path = `${getSigningBaseUrl(entityId, type)}/mobile-id/status`;

  const response = await getWithAuthentication<MobileSignatureStatusResponse>(
    getEndpoint(path),
    undefined,
  );
  return { ...response, statusCode: toSignatureStatus(response.statusCode) };
}

export async function getSmartIdSignatureChallengeCode({
  entityId,
  type = 'MANDATE',
}: {
  entityId: string;
  type?: SignableEntity;
}): Promise<string | null> {
  const path = `${getSigningBaseUrl(entityId, type)}/smart-id`;

  const { challengeCode } = await putWithAuthentication<MobileSignatureResponse>(
    getEndpoint(path),
    undefined,
  );
  return challengeCode;
}

export async function getSmartIdSignatureStatus({
  entityId,
  type = 'MANDATE',
}: {
  entityId: string;
  type?: SignableEntity;
}): Promise<MobileSignatureStatusResponse> {
  const path = `${getSigningBaseUrl(entityId, type)}/smart-id/status`;

  const response = await getWithAuthentication<MobileSignatureStatusResponse>(
    getEndpoint(path),
    undefined,
  );
  return { ...response, statusCode: toSignatureStatus(response.statusCode) };
}

export async function startIdCardSignature({
  entityId,
  type = 'MANDATE',
  certificate,
  supportedHashFunctions,
}: {
  entityId: string;
  certificate: string;
  supportedHashFunctions: string[];
  type?: SignableEntity;
}): Promise<IdCardSignatureResponse> {
  const path = `${getSigningBaseUrl(entityId, type)}/id-card`;

  return putWithAuthentication<IdCardSignatureResponse>(getEndpoint(path), {
    certificate,
    supportedHashFunctions,
  });
}

export async function persistIdCardSignature({
  entityId,
  type = 'MANDATE',
  signature,
}: {
  entityId: string;
  type?: SignableEntity;
  signature: string;
}): Promise<SignatureStatus> {
  const path = `${getSigningBaseUrl(entityId, type)}/id-card/signature`;

  const { statusCode } = await putWithAuthentication<IdCardSignatureStatusResponse>(
    getEndpoint(path),
    { signature },
  );
  return toSignatureStatus(statusCode);
}

export async function getIdCardSignatureStatus({
  entityId,
  type = 'MANDATE',
}: {
  entityId: string;
  type?: SignableEntity;
}): Promise<SignatureStatus> {
  const path = `${getSigningBaseUrl(entityId, type)}/id-card/status`;

  const { statusCode } = await getWithAuthentication<IdCardSignatureStatusResponse>(
    getEndpoint(path),
    undefined,
  );
  return toSignatureStatus(statusCode);
}

export function updateUserWithToken(user: User): Promise<User> {
  return patchWithAuthentication(getEndpoint('/v1/me'), user);
}

export function getUserConversionWithToken(): Promise<UserConversion> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me/conversion'), undefined),
    'conversion',
  );
}

export function getNudge(context: NudgeContext): Promise<NudgeDecision> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me/nudge'), { context }),
    'nudge',
  );
}

export function postPaymentRateRedirect(): Promise<PaymentRateRedirect> {
  return mockRequestInMockMode(
    () => postWithAuthentication(getEndpoint('/v1/me/payment-rate-redirect')),
    'paymentRateRedirect',
  );
}

export function postPaymentRateRedirectDismissal(): Promise<void> {
  return postWithAuthentication(getEndpoint('/v1/me/payment-rate-redirect/dismissal'));
}

export function getCapitalRowsWithToken(): Promise<CapitalRow[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me/capital'), undefined),
    'memberCapital',
  );
}

export function getCapitalTotal(): Promise<CapitalTotal> {
  return getWithAuthentication(getEndpoint('/v1/capital/total'), undefined);
}

export function createAmlCheck(
  type: string,
  success: boolean,
  metadata: Record<string, unknown>,
): Promise<AmlCheck> {
  return postWithAuthentication(getEndpoint('/v1/amlchecks'), {
    type,
    success,
    metadata,
  });
}

export function getMissingAmlChecks(): Promise<AmlCheck[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/amlchecks'), undefined),
    'amlChecks',
  );
}

export function getFunds(): Promise<Fund[]> {
  return mockRequestInMockMode(() => getWithAuthentication(getEndpoint('/v1/funds')), 'funds');
}

export function getSecondPillarNavHistories(startDate: string): Promise<FundNavHistory[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/funds/nav'), { pillar: 2, startDate }),
    'secondPillarNavHistories',
  );
}

export function getWorldMarketReturns(): Promise<WorldMarketReturns> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/benchmarks/world-market/returns')),
    'worldMarketReturns',
  );
}

export function getPendingApplications(): Promise<Application[]> {
  return mockRequestInMockMode(
    () =>
      getWithAuthentication(getEndpoint('/v1/applications'), {
        status: 'PENDING',
      }),
    'pendingApplications',
  );
}

export function getTransactions(): Promise<Transaction[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/transactions'), undefined),
    'transactions',
  );
}

export function getCapitalEvents(): Promise<CapitalEvent[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me/capital/events'), undefined),
    'capitalEvents',
  );
}

export function getMemberLookup(personalCode: string): Promise<MemberLookup> {
  return getWithAuthentication(
    getEndpoint(`/v1/members/lookup?personalCode=${personalCode}`),
    undefined,
  );
}

export function createCapitalTransferContract(
  createCapitalTransferDto: CreateCapitalTransferDto,
): Promise<CapitalTransferContract> {
  return postWithAuthentication(
    getEndpoint('/v1/capital-transfer-contracts'),
    createCapitalTransferDto,
  );
}

export function getCapitalTransferContract(id: number): Promise<CapitalTransferContract> {
  return getWithAuthentication(getEndpoint(`/v1/capital-transfer-contracts/${id}`));
}

export function getMyCapitalTransferContracts(): Promise<CapitalTransferContract[]> {
  return getWithAuthentication(getEndpoint(`/v1/capital-transfer-contracts`));
}

export function updateCapitalTransferContract(
  dto: UpdateCapitalTransferContractDto,
): Promise<CapitalTransferContract> {
  return patchWithAuthentication(getEndpoint(`/v1/capital-transfer-contracts/${dto.id}`), {
    state: dto.state,
  });
}

export function getContributions(): Promise<Contribution[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/contributions'), undefined),
    'contributions',
  );
}

export function getCompletedApplications(): Promise<Application[]> {
  return mockRequestInMockMode(
    () =>
      getWithAuthentication(getEndpoint('/v1/applications'), {
        status: 'COMPLETE',
      }),
    'completedApplications',
  );
}

export function getRejoinPermission(): Promise<RejoinPermission> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/rejoin-permission'), undefined),
    'rejoinPermission',
  );
}

export function getSecondPillarAssets(): Promise<SecondPillarAssets> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/second-pillar-assets'), undefined),
    'secondPillarAssets',
  );
}

export function getMandateDeadlines(): Promise<MandateDeadlines> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/mandate-deadlines'), undefined),
    'mandateDeadlines',
  );
}

export function createApplicationCancellation(applicationId: number): Promise<CancellationMandate> {
  return postWithAuthentication(getEndpoint(`/v1/applications/${applicationId}/cancellations`), {});
}

export function createSavingsFundPaymentCancellation(paymentId: string): Promise<void> {
  return deleteWithAuthentication(getEndpoint(`/v1/savings/payments/${paymentId}`));
}

export function createTrackedEvent(type: string, data: Record<string, unknown>): Promise<unknown> {
  if (isMockModeEnabled()) {
    return Promise.resolve(undefined);
  }
  return postWithAuthentication(getEndpoint('/v1/t'), { type, data });
}

export function getPaymentLink(payment: Payment): Promise<PaymentLink> {
  return getWithAuthentication(getEndpoint('/v1/payments/link'), payment);
}

export async function redirectToPayment(payment: Payment): Promise<{ openedInNewTab: boolean }> {
  const wndw = getWindow(payment.type);
  const paymentLink = await getPaymentLink(payment);
  if (!paymentLink.url) {
    throw new Error(`No payment URL returned for type=${payment.type}`);
  }
  wndw.location.replace(paymentLink.url);
  return { openedInNewTab: wndw !== window };
}

export async function cancelThirdPillarPaymentReminder(): Promise<void> {
  return postWithAuthentication(
    getEndpoint('/v1/third-pillar-payment-reminders/cancellations'),
    {},
  );
}

export async function confirmThirdPillarRecurringPayment(): Promise<void> {
  return postWithAuthentication(
    getEndpoint('/v1/me/third-pillar/recurring-payment-confirmations'),
    {},
  );
}

function getWindow(paymentType: PaymentType): Window {
  if (paymentType !== 'RECURRING' || isLoggedInThroughPartner()) {
    return window;
  }
  const newWindow = window.open('', '_blank'); // this might be blocked by popup blockers
  if (newWindow == null) {
    return window;
  }
  newWindow.document.write('Loading...');
  return newWindow;
}

const fetchSavingsFundBalance = async (): Promise<SourceFund | null> => {
  const fund = await getWithAuthentication<FundBalance>(
    getEndpoint('/v1/savings-account-statement'),
  );

  if (!fund) {
    return null;
  }

  return transformFundBalance(fund);
};

export async function getSavingsFundBalance(): Promise<SourceFund | null> {
  return mockRequestInMockMode(async () => {
    try {
      return await fetchSavingsFundBalance();
    } catch (error) {
      return null;
    }
  }, 'savingsFundBalance');
}

export async function getSavingsFundBalanceOrFail(): Promise<SourceFund | null> {
  return mockRequestInMockMode(fetchSavingsFundBalance, 'savingsFundBalance');
}

export async function getSavingsFundBankAccounts(): Promise<string[]> {
  return getWithAuthentication(getEndpoint('/v1/savings/bank-accounts'));
}

export async function createSavingsFundWithdrawal(
  withdrawal: SavingsFundWithdrawal,
): Promise<void> {
  return postWithAuthentication(getEndpoint('/v1/savings/redemptions'), withdrawal);
}

export async function cancelSavingsFundWithdrawal(withdrawalId: string): Promise<void> {
  return deleteWithAuthentication(getEndpoint(`/v1/savings/redemptions/${withdrawalId}`));
}

export function getRoles(): Promise<Role[]> {
  return mockRequestInMockMode(() => getWithAuthentication(getEndpoint('/v1/me/roles')), 'roles');
}

export function getPendingOnboardings(): Promise<PendingOnboarding[]> {
  return mockRequestInMockMode(
    () => getWithAuthentication(getEndpoint('/v1/me/pending-onboardings')),
    'pendingOnboardings',
  );
}

export async function switchRole(command: SwitchRoleCommand): Promise<Token> {
  const { access_token: accessToken, refresh_token: refreshToken } = await postWithAuthentication(
    getEndpoint('/v1/me/role'),
    command,
  );

  getAuthentication().update({
    accessToken,
    refreshToken,
    loginMethod: getAuthentication().loginMethod,
    signingMethod: getAuthentication().signingMethod,
  });

  return { accessToken, refreshToken };
}

export function getHackathonRegistration(): Promise<HackathonRegistration> {
  return getWithAuthentication(getEndpoint('/v1/hackathon-registration'));
}

export function saveHackathonRegistration(
  command: HackathonRegistrationCommand,
): Promise<HackathonRegistration> {
  return postWithAuthentication(getEndpoint('/v1/hackathon-registration'), command);
}

export function getHackathonIdeas(): Promise<HackathonIdeas> {
  return getWithAuthentication(getEndpoint('/v1/hackathon-ideas'));
}

export function submitHackathonIdea(command: HackathonIdeaCommand): Promise<HackathonIdea> {
  return postWithAuthentication(getEndpoint('/v1/hackathon-ideas'), command);
}

export async function getThirdPillarTaxHeadroom(): Promise<ThirdPillarTaxHeadroom | null> {
  const headroom = await getWithAuthentication<ThirdPillarTaxHeadroom | ''>(
    getEndpoint('/v1/third-pillar/tax-headroom'),
  );
  return headroom || null;
}

export async function createTaxDataConsent(): Promise<TaxDataConsent> {
  return postWithAuthentication<TaxDataConsent>(getEndpoint('/v1/tax-data-consents'));
}

export function downloadTaxDataConsentDocument(id: number): Promise<Blob> {
  return downloadFileWithAuthentication(getEndpoint(`/v1/tax-data-consents/${id}/document`));
}

export function expectYearlyIncome(amount: number): Promise<ThirdPillarTaxHeadroom> {
  return putWithAuthentication<ThirdPillarTaxHeadroom>(
    getEndpoint('/v1/third-pillar/tax-headroom/yearly-income'),
    { amount },
  );
}

export function correctExpectedIncome(
  month: string,
  amount: number,
): Promise<ThirdPillarTaxHeadroom> {
  return putWithAuthentication<ThirdPillarTaxHeadroom>(
    getEndpoint(`/v1/third-pillar/tax-headroom/expected-income/${month}`),
    { amount },
  );
}
