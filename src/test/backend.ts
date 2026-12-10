import {
  DefaultRequestMultipartBody,
  ResponseComposition,
  rest,
  RestContext,
  RestRequest,
} from 'msw';
import { SetupServer } from 'msw/node';
import queryString from 'qs';
import { isEqual } from 'lodash';
import moment from 'moment';
import {
  Application,
  CapitalEvent,
  CapitalRow,
  Conversion,
  Fund,
  FundBalance,
  FundNavHistory,
  Portfolio,
  WorldMarketReturns,
  Transaction,
  MemberCapitalListing,
  User,
  Role,
  MemberLookup,
  CapitalType,
  SecondPillarAssets,
  MandateDeadlines,
  RejoinDecision,
  ServiceStatus,
  ReceivedGift,
} from '../components/common/apiModels';
import { anAuthenticationManager } from '../components/common/authenticationManagerFixture';
import { parseJwt } from '../components/common/jwt';
import { smartIdCallbackPath } from '../components/login/constants';
import { ReturnsResponse } from '../components/account/ComparisonCalculator/api';
import {
  CreateMandateBatchDto,
  FundPensionStatus,
  MandateDto,
  WithdrawalsEligibility,
} from '../components/common/apiModels/withdrawals';
import {
  authErrorResponse,
  cancellationResponse,
  capitalRowsResponse,
  getMobileSignatureResponse,
  getMobileSignatureStatusResponse,
  mandateDeadlinesResponse,
  mockFunds,
  mockSecondPillarConversion,
  mockThirdPillarConversion,
  mockUser,
  mockValidatedCompany,
  secondPillarAssetsResponse,
  smartIdAuthenticationHash,
  smartIdCallbackRedemptionSecret,
  smartIdQrDeviceLink,
  smartIdWeb2AppLink,
  secondPillarPaymentRateChangeResponse,
  connectApprovalResponse,
  connectDenialResponse,
  connectLoginRequiredResponse,
  connectRequestNotFoundResponse,
  connectRequestResponse,
  connectedAppsResponse,
} from './backend-responses';
import {
  CapitalTransferContract,
  CreateCapitalTransferDto,
  UpdateCapitalTransferContractDto,
} from '../components/common/apiModels/capital-transfer';
import {
  HackathonIdea,
  HackathonIdeaCommand,
  HackathonIdeas,
  HackathonRegistration,
  HackathonRegistrationCommand,
} from '../components/common/apiModels/hackathon';
import { KycIdentity } from '../components/flows/savingsAccount/SavingsFundOnboarding/types.api';
import { NudgeDecision, PaymentRateRedirect } from '../components/common/apiModels/nudge';
import { ConnectedApp } from '../components/security/connectedApps/connectedApps.api';
import {
  TaxDataConsentStatus,
  ThirdPillarTaxHeadroom,
} from '../components/common/apiModels/taxHeadroom';

export function cancellationBackend(server: SetupServer): {
  cancellationCreated: boolean;
} {
  const backend = {
    cancellationCreated: false,
  };
  server.use(
    rest.post('http://localhost/v1/applications/123/cancellations', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      backend.cancellationCreated = true;
      return res(ctx.status(200), ctx.json(cancellationResponse));
    }),
  );
  return backend;
}

export const mandateDownloadBackend = (server: SetupServer): void => {
  server.use(
    rest.get('http://localhost/v1/mandates/1/file', async (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      return res(ctx.status(200), ctx.text('fake mandate'));
    }),
  );
};

export function mandatePreviewBackend(server: SetupServer): {
  previewDownloaded: boolean;
} {
  const backend = {
    previewDownloaded: false,
  };
  server.use(
    rest.get('http://localhost/v1/mandates/1/file/preview', async (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      backend.previewDownloaded = true;
      return res(ctx.status(200), ctx.text('fake mandate preview'));
    }),
  );
  return backend;
}

export const mandateBatchBackend = (server: SetupServer): { created: CreateMandateBatchDto[] } => {
  const backend = { created: [] as CreateMandateBatchDto[] };
  server.use(
    rest.post(
      'http://localhost/v1/mandate-batches',
      async (req: RestRequest<CreateMandateBatchDto>, res, ctx) => {
        if (req.headers.get('Authorization') !== 'Bearer an access token') {
          return res(ctx.status(401), ctx.json(authErrorResponse));
        }

        backend.created.push(req.body);
        const mandates: MandateDto[] = req.body.mandates.map((mandate, idx) => ({
          ...mandate,
          id: idx + 1,
          createdDate: '2024-01-01',
        }));

        return res(
          ctx.status(200),
          ctx.json({
            id: 1,
            mandates,
          }),
        );
      },
    ),
  );
  return backend;
};

export function rejoinPermissionBackend(
  server: SetupServer,
  {
    permitted,
    decision = permitted ? 'PERMITTED' : 'REFUSED_BY_PENSIONIKESKUS',
  }: { permitted: boolean; decision?: RejoinDecision },
): void {
  server.use(
    rest.get('http://localhost/v1/rejoin-permission', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      return res(ctx.status(200), ctx.json({ permitted, decision }));
    }),
  );
}

export function smartIdMandateSigningBackend(
  server: SetupServer,
  options: { challengeCode?: string } = {},
): {
  mandateSigned: boolean;
} {
  const backend = {
    mandateSigned: false,
  };
  server.use(
    rest.put('http://localhost/v1/mandates/1/signature/smart-id', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      backend.mandateSigned = true;
      return res(ctx.status(200), ctx.json(getMobileSignatureResponse(options.challengeCode)));
    }),
    rest.get('http://localhost/v1/mandates/1/signature/smart-id/status', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      return res(ctx.status(200), ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
    }),
  );
  return backend;
}

export function smartIdMandateBatchSigningBackend(
  server: SetupServer,
  options: { challengeCode?: string } = {},
): {
  signed: boolean;
} {
  const backend = {
    signed: false,
    statusCount: 0,
  };
  server.use(
    rest.put('http://localhost/v1/mandate-batches/1/signature/smart-id', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      backend.signed = true;
      return res(ctx.status(200), ctx.json(getMobileSignatureResponse(null)));
    }),
    rest.get('http://localhost/v1/mandate-batches/1/signature/smart-id/status', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }

      backend.statusCount += 1;

      if (backend.statusCount >= 2) {
        return res(ctx.status(200), ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
      }

      return res(
        ctx.status(200),
        ctx.json(
          getMobileSignatureStatusResponse('OUTSTANDING_TRANSACTION', options.challengeCode),
        ),
      );
    }),
  );
  return backend;
}

type SmartIdAuthenticationBackend = {
  resolvePolling: () => void;
  failPollingWith: (errorCode: string) => void;
  acceptCallbackInAnotherTab: () => void;
  holdSessionStarts: () => () => void;
  heldSessionStarts: number;
  startSession: () => string;
  startedSessions: number;
  acceptedCallbacks: number;
  startedFlows: string[];
  deviceLinkRememberMeChoices: (boolean | undefined)[];
  deviceLinkReturnPaths: (string | undefined)[];
  callbackAddress: () => string;
  rememberedAccount: { firstName: string; lastName: string } | null;
};

const PATH_ON_THIS_SITE_LIKE_THE_BACKEND_ACCEPTS = /^\/(?![/\\])\S{0,2047}$/;

export function episStatusBackend(
  server: SetupServer,
  epis: ServiceStatus['epis'] = 'HEALTHY',
): { asked: boolean } {
  const status = { asked: false };
  server.use(
    rest.get('http://localhost/v1/status', (req, res, ctx) => {
      status.asked = true;
      return res(ctx.json({ epis }));
    }),
  );
  return status;
}

export function smartIdAuthenticationBackend(
  server: SetupServer,
  options: {
    language?: string;
    loseFirstCallbackAnswer?: boolean;
    rejectCallback?: boolean;
    rememberedAccount?: { firstName: string; lastName: string };
    verificationCode?: string;
    issueAccessToken?: () => string;
  } = {},
): SmartIdAuthenticationBackend {
  let pollingResolved = false;
  let pollingFailure: string | null = null;
  let sessionStartHold: Promise<void> | null = null;
  let elapsedSeconds = 0;
  let latestAuthenticationHash: string | null = null;
  const backend: SmartIdAuthenticationBackend = {
    resolvePolling: () => undefined,
    failPollingWith: (errorCode) => {
      pollingFailure = errorCode;
    },
    acceptCallbackInAnotherTab: () => {
      backend.acceptedCallbacks += 1;
      latestAuthenticationHash = smartIdCallbackRedemptionSecret(backend.acceptedCallbacks);
    },
    holdSessionStarts: () => {
      let release = () => {};
      sessionStartHold = new Promise((resolve) => {
        release = () => {
          sessionStartHold = null;
          resolve();
        };
      });
      return release;
    },
    heldSessionStarts: 0,
    startSession: () => {
      backend.startedSessions += 1;
      latestAuthenticationHash = smartIdAuthenticationHash(backend.startedSessions);
      return latestAuthenticationHash;
    },
    startedSessions: 0,
    acceptedCallbacks: 0,
    startedFlows: [],
    deviceLinkRememberMeChoices: [],
    deviceLinkReturnPaths: [],
    callbackAddress: () => {
      const returnPath = backend.deviceLinkReturnPaths[backend.deviceLinkReturnPaths.length - 1];
      const returningTo = returnPath ? `returnPath=${encodeURIComponent(returnPath)}&` : '';
      return `${smartIdCallbackPath}?${returningTo}value=a-callback-value&sessionSecretDigest=a-digest&userChallengeVerifier=a-verifier`;
    },
    rememberedAccount: options.rememberedAccount ?? null,
  };

  server.use(
    rest.get('http://localhost/v1/smart-id/login/remembered-account', (req, res, ctx) =>
      backend.rememberedAccount
        ? res(ctx.status(200), ctx.json(backend.rememberedAccount))
        : res(ctx.status(204)),
    ),

    rest.delete('http://localhost/v1/smart-id/login/remembered-account', (req, res, ctx) => {
      backend.rememberedAccount = null;
      return res(ctx.status(204));
    }),

    rest.post('http://localhost/v1/smart-id/login', async (req, res, ctx) => {
      if (sessionStartHold) {
        backend.heldSessionStarts += 1;
        await sessionStartHold;
      }
      const {
        flow,
        language = 'et',
        rememberMe,
        returnPath,
      } = req.body as {
        flow?: string;
        language?: string;
        rememberMe?: unknown;
        returnPath?: string;
      };
      if (!flow) {
        return res(ctx.status(400), ctx.json({ errors: [{ code: 'flow.required' }] }));
      }
      if (
        returnPath !== undefined &&
        !PATH_ON_THIS_SITE_LIKE_THE_BACKEND_ACCEPTS.test(returnPath)
      ) {
        return res(ctx.status(400), ctx.json({ errors: [{ code: 'Pattern' }] }));
      }
      if (rememberMe !== undefined && typeof rememberMe !== 'boolean') {
        return res(ctx.status(400), ctx.json({ errors: [{ code: 'remember.me.invalid' }] }));
      }
      if (options.language && language !== options.language) {
        return res(ctx.status(400), ctx.json({ errors: [{ code: 'smart.id.technical.error' }] }));
      }
      if (flow === 'NOTIFICATION' && !backend.rememberedAccount) {
        return res(ctx.status(401), ctx.json({ errors: [{ code: 'auth.session.not.found' }] }));
      }
      const authenticationHash = backend.startSession();
      backend.startedFlows.push(flow);
      if (flow === 'DEVICE_LINK') {
        backend.deviceLinkRememberMeChoices.push(rememberMe);
        backend.deviceLinkReturnPaths.push(returnPath);
      }
      if (flow === 'NOTIFICATION') {
        return res(
          ctx.status(200),
          ctx.json({
            flow: 'NOTIFICATION',
            web2AppLink: null,
            verificationCode: options.verificationCode ?? '1234',
            authenticationHash,
          }),
        );
      }
      return res(
        ctx.status(200),
        ctx.json({
          flow: 'DEVICE_LINK',
          web2AppLink: smartIdWeb2AppLink(language),
          verificationCode: null,
          authenticationHash,
        }),
      );
    }),

    rest.get('http://localhost/v1/smart-id/login/qr-code', (req, res, ctx) => {
      elapsedSeconds += 1;
      return res(ctx.status(200), ctx.json({ deviceLink: smartIdQrDeviceLink(elapsedSeconds) }));
    }),

    rest.post('http://localhost/v1/smart-id/login/callback', (req, res, ctx) => {
      const body = req.body as { value?: string };
      if (!latestAuthenticationHash) {
        return res(ctx.status(401), ctx.json({ errors: [{ code: 'auth.session.not.found' }] }));
      }
      if (options.rejectCallback || !body.value) {
        return res(ctx.status(401), ctx.json({ errors: [{ code: 'smart.id.callback.invalid' }] }));
      }
      backend.acceptedCallbacks += 1;
      latestAuthenticationHash = smartIdCallbackRedemptionSecret(backend.acceptedCallbacks);
      if (options.loseFirstCallbackAnswer && backend.acceptedCallbacks === 1) {
        return new Promise<never>(() => {});
      }
      return res(ctx.status(200), ctx.json({ authenticationHash: latestAuthenticationHash }));
    }),

    rest.post('http://localhost/oauth/token', (req, res, ctx) => {
      const body = queryString.parse(req.body as string);
      if (
        body.grant_type !== 'SMART_ID' ||
        body.client_id !== 'onboarding-client' ||
        req.headers.get('Authorization') !==
          'Basic b25ib2FyZGluZy1jbGllbnQ6b25ib2FyZGluZy1jbGllbnQ='
      ) {
        return res(
          ctx.status(401),
          ctx.json({ error: 'wrong grant type, client id or basic auth' }),
        );
      }

      if (!latestAuthenticationHash || body.authenticationHash !== latestAuthenticationHash) {
        return res(ctx.status(401), ctx.json({ errors: [{ code: 'auth.session.not.found' }] }));
      }

      if (pollingFailure) {
        return res(ctx.status(400), ctx.json({ errors: [{ code: pollingFailure }] }));
      }

      if (!pollingResolved) {
        return res(ctx.status(200), ctx.json({ error: 'AUTHENTICATION_NOT_COMPLETE' }));
      }

      return res(
        ctx.status(200),
        ctx.json({
          access_token: options.issueAccessToken?.() ?? 'an access token',
          refresh_token: 'mock refresh token',
        }),
      );
    }),
  );
  backend.resolvePolling = () => {
    pollingResolved = true;
  };
  return backend;
}

type MobileIdLoginStart = { personalCode?: string; phoneNumber?: string; rememberMe?: boolean };

export function mobileIdAuthenticationBackend(
  server: SetupServer,
  options: {
    challengeCode?: string;
    identityCode?: string;
    phoneNumber?: string;
    failWith?: string;
    rememberedPersonalCodes?: string[];
    rememberedNumberStopsWorking?: boolean;
    rememberedPerson?: { firstName: string };
    issueAccessToken?: () => string;
  } = {},
): {
  resolvePolling: () => void;
  rememberedLookups: string[];
  startedLogins: MobileIdLoginStart[];
  rememberedPerson: { firstName: string } | null;
  rememberedPersonLogins: number;
} {
  let pollingResolved = false;
  const rememberedPersonalCodes = new Set(options.rememberedPersonalCodes ?? []);
  const backend = {
    resolvePolling: () => {
      pollingResolved = true;
    },
    rememberedLookups: [] as string[],
    startedLogins: [] as MobileIdLoginStart[],
    rememberedPerson: options.rememberedPerson ?? null,
    rememberedPersonLogins: 0,
  };

  server.use(
    rest.get('http://localhost/v1/mobile-id/login/remembered-person', (req, res, ctx) =>
      backend.rememberedPerson
        ? res(ctx.status(200), ctx.json(backend.rememberedPerson))
        : res(ctx.status(204)),
    ),

    rest.delete('http://localhost/v1/mobile-id/login/remembered-person', (req, res, ctx) => {
      backend.rememberedPerson = null;
      return res(ctx.status(204));
    }),

    rest.post('http://localhost/v1/mobile-id/login/remembered-person', (req, res, ctx) => {
      if (!backend.rememberedPerson) {
        return res(
          ctx.status(400),
          ctx.json({ errors: [{ code: 'mobile.id.phone.number.required' }] }),
        );
      }
      backend.rememberedPersonLogins += 1;
      return res(ctx.status(200), ctx.json(getMobileSignatureResponse(options.challengeCode)));
    }),

    rest.post('http://localhost/v1/mobile-id/login/remembered', (req, res, ctx) => {
      const { personalCode } = req.body as { personalCode: string };
      backend.rememberedLookups.push(personalCode);
      return res(
        ctx.status(200),
        ctx.json({ remembered: rememberedPersonalCodes.has(personalCode) }),
      );
    }),

    rest.post('http://localhost/authenticate', (req, res, ctx) => {
      const body = req.body as DefaultRequestMultipartBody;
      const { personalCode, phoneNumber, rememberMe } = body as {
        personalCode?: string;
        phoneNumber?: string;
        rememberMe?: unknown;
      };
      if (
        body.type !== 'MOBILE_ID' ||
        (options.identityCode && personalCode !== options.identityCode)
      ) {
        return res(ctx.status(401), ctx.json({ error: 'wrong method or id code' }));
      }
      if (rememberMe !== undefined && typeof rememberMe !== 'boolean') {
        return res(ctx.status(400), ctx.json({ errors: [{ code: 'remember.me.invalid' }] }));
      }
      backend.startedLogins.push({ personalCode, phoneNumber, rememberMe });
      if (!phoneNumber) {
        const usableRememberedNumber =
          rememberedPersonalCodes.has(personalCode ?? '') && !options.rememberedNumberStopsWorking;
        if (!usableRememberedNumber) {
          rememberedPersonalCodes.delete(personalCode ?? '');
          return res(
            ctx.status(400),
            ctx.json({ errors: [{ code: 'mobile.id.phone.number.required' }] }),
          );
        }
      } else if (options.phoneNumber && phoneNumber !== options.phoneNumber) {
        return res(ctx.status(401), ctx.json({ error: 'wrong number' }));
      }
      return res(ctx.status(200), ctx.json(getMobileSignatureResponse(options.challengeCode)));
    }),

    rest.post('http://localhost/oauth/token', (req, res, ctx) => {
      const body = queryString.parse(req.body as string);
      if (
        body.grant_type !== 'MOBILE_ID' ||
        body.client_id !== 'onboarding-client' ||
        req.headers.get('Authorization') !==
          'Basic b25ib2FyZGluZy1jbGllbnQ6b25ib2FyZGluZy1jbGllbnQ='
      ) {
        return res(
          ctx.status(401),
          ctx.json({ error: 'wrong grant type, client id or basic auth' }),
        );
      }

      if (options.failWith) {
        return res(ctx.status(400), ctx.json({ errors: [{ code: options.failWith }] }));
      }

      if (!pollingResolved) {
        return res(ctx.status(200), ctx.json({ error: 'AUTHENTICATION_NOT_COMPLETE' }));
      }

      return res(
        ctx.status(200),
        ctx.json({
          access_token: options.issueAccessToken?.() ?? 'an access token',
          refresh_token: 'mock refresh token',
        }),
      );
    }),
  );
  return backend;
}

export function webEidAuthenticationBackend(
  server: SetupServer,
  options: { issueAccessToken?: () => string } = {},
): void {
  server.use(
    rest.post('http://localhost/authenticate', (req, res, ctx) =>
      (req.body as { type?: string }).type === 'ID_CARD'
        ? res(ctx.status(200), ctx.json({ challengeCode: 'a-web-eid-challenge' }))
        : res(ctx.status(401), ctx.json({ error: 'wrong method' })),
    ),
    rest.post('http://localhost/oauth/token', (req, res, ctx) => {
      const body = queryString.parse(req.body as string);
      if (
        body.grant_type !== 'ID_CARD' ||
        body.client_id !== 'onboarding-client' ||
        req.headers.get('Authorization') !==
          'Basic b25ib2FyZGluZy1jbGllbnQ6b25ib2FyZGluZy1jbGllbnQ='
      ) {
        return res(
          ctx.status(401),
          ctx.json({ error: 'wrong grant type, client id or basic auth' }),
        );
      }

      return res(
        ctx.status(200),
        ctx.json({
          access_token: options.issueAccessToken?.() ?? 'an access token',
          refresh_token: 'mock refresh token',
        }),
      );
    }),
  );
}

export function partnerAuthenticationBackend(server: SetupServer): void {
  server.use(
    rest.post('http://localhost/oauth/token', (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          access_token: anAuthenticationManager().accessToken,
          refresh_token: anAuthenticationManager().refreshToken,
        }),
      ),
    ),
  );
}

export function userBackend(
  server: SetupServer,
  overrides: Partial<User> = {},
  expectedUser: Partial<User> = mockUser,
): void {
  server.use(
    rest.get('http://localhost/v1/me', (req, res, ctx) =>
      res(
        ctx.json({
          ...mockUser,
          ...overrides,
        }),
      ),
    ),
    rest.patch('http://localhost/v1/me', (req, res, ctx) => {
      const user = {
        ...mockUser,
        ...overrides,
        ...expectedUser,
      };

      if (!isEqual(expectedUser, req.body)) {
        return res(ctx.status(500), ctx.json({ errors: [] }));
      }

      return res(ctx.json({ ...user, contactDetailsLastUpdateDate: moment().toISOString() }));
    }),
  );
}

export function userConversionBackend(
  server: SetupServer,
  secondPillarOverrides: Partial<Conversion> = {},
  thirdPillarOverrides: Partial<Conversion> = {},
): void {
  server.use(
    rest.get('http://localhost/v1/me/conversion', (req, res, ctx) =>
      res(
        ctx.json({
          secondPillar: {
            ...mockSecondPillarConversion,
            ...secondPillarOverrides,
          },
          thirdPillar: {
            ...mockThirdPillarConversion,
            ...thirdPillarOverrides,
          },
        }),
      ),
    ),
  );
}

export function amlChecksBackend(server: SetupServer): void {
  server.use(rest.get('http://localhost/v1/amlchecks', (req, res, ctx) => res(ctx.json([]))));
  server.use(
    rest.post('http://localhost/v1/amlchecks', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      return res(ctx.status(200), ctx.json(req.body));
    }),
  );
}

export function pensionAccountStatementBackend(
  server: SetupServer,
  fundBalances: FundBalance[] | null = null,
): void {
  server.use(
    rest.get('http://localhost/v1/pension-account-statement', (req, res, ctx) => {
      const defaultFundBalances: FundBalance[] = [
        {
          fund: {
            fundManager: { name: 'Tuleva' },
            isin: 'EE3600109435',
            name: 'Tuleva World Stocks Pension Fund',
            managementFeeRate: 0.0034,
            pillar: 2,
            ongoingChargesFigure: 0.0028,
            status: 'ACTIVE',
            inceptionDate: '2017-01-01',
            nav: 0.87831,
          },
          value: 15000.0,
          unavailableValue: 0,
          currency: 'EUR',
          activeContributions: false,
          contributions: 12345.67,
          subtractions: 0,
          profit: 2654.33,
          units: 15000 / 0.87831, // cross-referenced from fund backend, those values are actually used
        },
        {
          fund: {
            fundManager: { name: 'Swedbank' },
            isin: 'EE3600019758',
            name: 'Swedbank Pension Fund K60',
            managementFeeRate: 0.0083,
            pillar: 2,
            ongoingChargesFigure: 0.0065,
            status: 'ACTIVE',
            inceptionDate: '2017-01-01',
            nav: 1.46726,
          },
          value: 100000,
          unavailableValue: 0,
          currency: 'EUR',
          activeContributions: true,
          contributions: 112233.44,
          subtractions: 0,
          profit: -12233.44,
          units: 100000 / 1.46726,
        },
        {
          fund: {
            fundManager: { name: 'Tuleva' },
            isin: 'EE3600001707',
            name: 'Tuleva III Samba Pensionifond',
            managementFeeRate: 0.003,
            pillar: 3,
            ongoingChargesFigure: 0.0029,
            status: 'ACTIVE',
            inceptionDate: '2017-01-01',
            nav: 0.7813, // cross-referenced from fund backend, those values are actually used
          },
          value: 5699.36,
          unavailableValue: 0,
          currency: 'EUR',
          activeContributions: true,
          contributions: 9876.54,
          subtractions: 0,
          profit: -1876.54,
          units: 5699.36 / 0.7813,
        },
      ];
      return res(ctx.json(fundBalances || defaultFundBalances));
    }),
  );
}

export function fundsBackend(server: SetupServer, funds: Fund[] = mockFunds): void {
  server.use(rest.get('http://localhost/v1/funds', (req, res, ctx) => res(ctx.json(funds))));
}

export function secondPillarNavHistoriesBackend(
  server: SetupServer,
  navHistories: FundNavHistory[] = [],
): { requestedStartDates: string[] } {
  const requestedStartDates: string[] = [];
  server.use(
    rest.get('http://localhost/v1/funds/nav', (req, res, ctx) => {
      if (req.url.searchParams.get('pillar') !== '2') {
        return res(ctx.status(400));
      }
      requestedStartDates.push(req.url.searchParams.get('startDate') ?? '');
      return res(ctx.json(navHistories));
    }),
  );
  return { requestedStartDates };
}

export function worldMarketReturnsBackend(
  server: SetupServer,
  worldMarketReturns: WorldMarketReturns = { returns: [] },
): void {
  server.use(
    rest.get('http://localhost/v1/benchmarks/world-market/returns', (req, res, ctx) =>
      res(ctx.json(worldMarketReturns)),
    ),
  );
}

export function secondPillarAssetsBackend(
  server: SetupServer,
  overrides: Partial<SecondPillarAssets> = {},
): void {
  server.use(
    rest.get('http://localhost/v1/second-pillar-assets', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      return res(ctx.json({ ...secondPillarAssetsResponse, ...overrides }));
    }),
  );
}

let returnData: ReturnsResponse | undefined;

export function setReturnsData(data: ReturnsResponse | undefined): void {
  returnData = data;
}

export function returnsBackend(server: SetupServer): void {
  server.use(
    rest.get('http://localhost/v1/returns', (req, res, ctx) => {
      const data = returnData || {
        from: '2018-06-06',
        returns: [
          {
            key: 'MSCI_ACWI_ADJUSTED',
            rate: 0.09,
            amount: 16000.0,
            paymentsSum: 14000.0,
            currency: 'EUR',
            type: 'INDEX',
          },
          {
            key: 'SECOND_PILLAR',
            rate: 0.07,
            amount: 11000.0,
            paymentsSum: 15000.0,
            currency: 'EUR',
            type: 'PERSONAL',
          },
        ],
      };
      return res(ctx.json(data));
    }),
  );
}

export function userCapitalBackend(
  server: SetupServer,
  capitalRows: CapitalRow[] = capitalRowsResponse,
): void {
  server.use(
    rest.get('http://localhost/v1/me/capital', (req, res, ctx) => res(ctx.json(capitalRows))),
    rest.get('http://localhost/v1/capital/total', (req, res, ctx) =>
      res(
        ctx.json({
          unitAmount: 5000000.0,
          totalValue: 8000000.0,
          unitPrice: 1.6,
        }),
      ),
    ),
  );
}

export function applicationsBackend(server: SetupServer, applications: Application[] = []): void {
  server.use(
    rest.get('http://localhost/v1/applications', (req, res, ctx) => res(ctx.json(applications))),
  );
}

export function transactionsBackend(server: SetupServer, transactions: Transaction[] = []): void {
  server.use(
    rest.get('http://localhost/v1/transactions', (req, res, ctx) => res(ctx.json(transactions))),
  );
}

export function portfolioBackend(
  server: SetupServer,
  portfolio: Portfolio = emptyPortfolio(),
): void {
  server.use(
    rest.get('http://localhost/v1/portfolio', (req, res, ctx) =>
      res(
        ctx.json({
          ...portfolio,
          from: req.url.searchParams.get('from') ?? portfolio.from,
          to: req.url.searchParams.get('to') ?? portfolio.to,
        }),
      ),
    ),
  );
}

function emptyPortfolio(): Portfolio {
  const today = moment().format('YYYY-MM-DD');
  return {
    from: today,
    to: today,
    groups: [],
    series: [],
  };
}

export function paymentLinkBackend(server: SetupServer): void {
  server.use(
    rest.get('http://localhost/v1/payments/link', (req, res, ctx) => {
      const type = req.url.searchParams.get('type');
      const channel = req.url.searchParams.get('paymentChannel');
      const amount = req.url.searchParams.get('amount');
      const personalCode = req.url.searchParams.get('recipientPersonalCode');
      if (type === 'SAVINGS_RECURRING') {
        const base = {
          type: 'PREFILLED' as const,
          recipientName: 'Tuleva Täiendav Kogumisfond',
          recipientIban: 'EE711010220306707220',
          description: personalCode,
          amount,
        };
        if (!channel) {
          return res(ctx.json(base));
        }
        const hostsWithOwnDomain: Record<string, string> = {
          WISE: 'wise.com',
          CITADELE: 'online.citadele.lv',
          BIGBANK: 'auth.bigbank.eu',
        };
        const host = hostsWithOwnDomain[channel] ?? `${channel.toLowerCase()}.ee`;
        return res(
          ctx.json({
            ...base,
            url: `https://${host}/recurring?amount=${amount}&desc=${personalCode}`,
          }),
        );
      }
      if (type === 'RECURRING') {
        return res(
          ctx.json({
            type: 'REDIRECT' as const,
            url:
              `https://${req.url.searchParams.get('paymentChannel')}.EE` +
              `/${req.url.searchParams.get('type')}` +
              `.${req.url.searchParams.get('amount')}` +
              `.${req.url.searchParams.get('currency')}`,
          }),
        );
      }
      return res(
        ctx.json({
          type: 'REDIRECT' as const,
          url:
            `https://sandbox-payments.montonio.com?payment_token=example.jwt.token.with` +
            `.${req.url.searchParams.get('amount')}` +
            `.${req.url.searchParams.get('currency')}` +
            `.${req.url.searchParams.get('paymentChannel')}`,
        }),
      );
    }),
  );
}

export function secondPillarPaymentRateBackend(server: SetupServer): {
  mandateCreated: boolean;
} {
  const backend = {
    mandateCreated: false,
  };
  server.use(
    rest.post('http://localhost/v1/second-pillar-payment-rates', (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json(authErrorResponse));
      }
      backend.mandateCreated = true;
      return res(ctx.status(200), ctx.json(secondPillarPaymentRateChangeResponse));
    }),
  );
  return backend;
}

export function withdrawalsEligibilityBackend(
  server: SetupServer,
  eligibility: WithdrawalsEligibility = {
    age: 60,
    hasReachedEarlyRetirementAge: true,
    canWithdrawThirdPillarWithReducedTax: true,
    canWithdrawThirdPillarWithReducedTaxFrom: '2024-10-01',
    earlyRetirementDate: '2024-10-01',
    recommendedDurationYears: 20,
    arrestsOrBankruptciesPresent: false,
  },
) {
  server.use(
    rest.get('http://localhost/v1/withdrawals/eligibility', (req, res, ctx) =>
      res(ctx.json(eligibility)),
    ),
  );
}

export function memberCapitalListingsBackend(
  server: SetupServer,
  listings: MemberCapitalListing[] = [
    {
      id: 1,
      type: 'BUY',
      bookValue: 10,
      totalPrice: 20,
      language: 'en',
      isOwnListing: false,
      currency: 'EUR',
      expiryTime: moment().add(1, 'months').toISOString(),
      createdTime: moment().subtract(5, 'days').toISOString(),
    },
    {
      id: 2,
      type: 'SELL',
      bookValue: 100,
      totalPrice: 250,
      currency: 'EUR',
      isOwnListing: false,
      language: 'et',
      expiryTime: moment().add(1, 'months').toISOString(),
      createdTime: moment().subtract(5, 'days').toISOString(),
    },
    {
      id: 3,
      type: 'BUY',
      bookValue: 10000,
      language: 'en',
      totalPrice: 23400,
      currency: 'EUR',
      isOwnListing: true,
      expiryTime: moment().add(1, 'months').toISOString(),
      createdTime: moment().subtract(5, 'days').toISOString(),
    },
  ],
) {
  server.use(
    rest.get('http://localhost/v1/listings', (req, res, ctx) => res(ctx.json(listings))),
    rest.head('http://localhost/v1/listings', (req, res, ctx) =>
      res(ctx.set('x-total-count', listings.length.toString()), ctx.status(200)),
    ),
    rest.post('http://localhost/v1/listings', (req, res, ctx) => {
      const body = req.body as Record<string, unknown>;

      return res(
        ctx.json({
          ...body,
          id: 99,
          createdTime: moment().toISOString(),
        }),
      );
    }),
    rest.post('http://localhost/v1/listings/*/preview-message', (req, res, ctx) =>
      res(ctx.body('Hello! Test message!')),
    ),
    rest.post('http://localhost/v1/listings/*/contact', (req, res, ctx) =>
      res(ctx.json({ status: 'sent' })),
    ),
    rest.delete('http://localhost/v1/listings/*', (req, res) => res()),
  );
}

export function memberLookupBackend(
  server: SetupServer,
  member: MemberLookup = {
    id: 1,
    memberNumber: 9999,
    firstName: 'Olev',
    lastName: 'Ostja',
    personalCode: '30303039914',
  },
) {
  server.use(
    rest.get('http://localhost/v1/members/lookup', (req, res, ctx) => {
      if (req.url.searchParams.get('personalCode') !== member.personalCode) {
        return res(ctx.status(400));
      }

      return res(ctx.json(member));
    }),
  );
}

export function capitalTransferContractBackend(
  server: SetupServer,
  {
    contract = {
      id: 1,
      buyer: {
        id: 1,
        memberNumber: 10,
        firstName: 'Olev',
        lastName: 'Ostja',
        personalCode: '30303039914',
      },
      seller: {
        id: 2,
        memberNumber: mockUser.memberNumber as number,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName,
        personalCode: mockUser.personalCode,
      },
      iban: 'EE_TEST_IBAN',
      transferAmounts: [{ type: 'CAPITAL_PAYMENT', bookValue: 1000, price: 2000 }],
      state: 'SELLER_SIGNED',
      createdAt: '2025-07-21T07:00:00+0000',
      updatedAt: '2025-07-21T07:00:00+0000',
    },
    currentRole = 'SELLER',
    activeContracts = [],
    expectedBookValues = {},
  }: Partial<{
    contract: CapitalTransferContract;
    currentRole: 'BUYER' | 'SELLER';
    activeContracts: CapitalTransferContract[];
    expectedBookValues: Partial<Record<CapitalType, number>>;
  }> = {},
) {
  let { state } = contract;
  server.use(
    rest.post('http://localhost/v1/capital-transfer-contracts', (req, res, ctx) => {
      if (Object.keys(expectedBookValues).length > 0) {
        const amountsInCreationDto = (req.body as CreateCapitalTransferDto).transferAmounts;

        const allAmountsMatchExact = amountsInCreationDto.every(
          (transferAmount) => transferAmount.bookValue === expectedBookValues[transferAmount.type],
        );

        if (!allAmountsMatchExact) {
          // eslint-disable-next-line no-console
          console.error('Invalid amounts', amountsInCreationDto, 'expected', expectedBookValues);
          return res(ctx.status(400), ctx.json({ error: 'Not enough capital' }));
        }
      }
      return res(ctx.json({ ...contract, state }));
    }),
    rest.get('http://localhost/v1/capital-transfer-contracts', (req, res, ctx) =>
      res(ctx.json([{ ...contract, state }, ...activeContracts])),
    ),
    rest.get('http://localhost/v1/capital-transfer-contracts/1', (req, res, ctx) =>
      res(ctx.json({ ...contract, state })),
    ),
    rest.patch<{ state: UpdateCapitalTransferContractDto['state'] }>(
      'http://localhost/v1/capital-transfer-contracts/1',
      (req, res, ctx) => {
        state = req.body.state;
        return res(ctx.json({ ...contract, state }));
      },
    ),
  );

  const signingBackend = {
    signed: false,
    statusCount: 0,
  };

  server.use(
    rest.put(
      'http://localhost/v1/capital-transfer-contracts/1/signature/smart-id',
      (req, res, ctx) => {
        if (req.headers.get('Authorization') !== 'Bearer an access token') {
          return res(ctx.status(401), ctx.json(authErrorResponse));
        }
        signingBackend.signed = true;
        return res(ctx.status(200), ctx.json(getMobileSignatureResponse(null)));
      },
    ),
    rest.get(
      'http://localhost/v1/capital-transfer-contracts/1/signature/smart-id/status',
      (req, res, ctx) => {
        if (req.headers.get('Authorization') !== 'Bearer an access token') {
          return res(ctx.status(401), ctx.json(authErrorResponse));
        }

        signingBackend.statusCount += 1;

        if (signingBackend.statusCount >= 2) {
          state = `${currentRole}_SIGNED`;
          return res(ctx.status(200), ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
        }

        return res(
          ctx.status(200),
          ctx.json(getMobileSignatureStatusResponse('OUTSTANDING_TRANSACTION')),
        );
      },
    ),
  );
  return signingBackend;
}

export function fundPensionStatusBackend(
  server: SetupServer,
  fundPensionStatus: FundPensionStatus = {
    fundPensions: [],
  },
) {
  server.use(
    rest.get('http://localhost/v1/withdrawals/fund-pension-status', (req, res, ctx) =>
      res(ctx.json(fundPensionStatus)),
    ),
  );
}

export function capitalEventsBackend(server: SetupServer, capitalEvents: CapitalEvent[] = []) {
  server.use(
    rest.get('http://localhost/v1/me/capital/events', (req, res, ctx) =>
      res(ctx.json(capitalEvents)),
    ),
  );
}

export function mandateDeadlinesBackend(
  server: SetupServer,
  mandateDeadlines: MandateDeadlines = mandateDeadlinesResponse,
): void {
  server.use(
    rest.get('http://localhost/v1/mandate-deadlines', (req, res, ctx) =>
      res(ctx.json(mandateDeadlines)),
    ),
  );
}

export function mandatesBackend(
  server: SetupServer,
  expectedRequest: unknown | null = null,
  pillar: 2 | 3 = 2,
) {
  server.use(
    rest.post('http://localhost/v1/mandates', (req, res, ctx) => {
      if (
        expectedRequest !== null &&
        JSON.stringify(req.body) !== JSON.stringify(expectedRequest)
      ) {
        return res(ctx.status(500), ctx.json({ error: 'wrong request body for mandate' }));
      }

      return res(ctx.json({ id: 1, pillar }));
    }),
  );
}

export function switchRoleBackend(server: SetupServer): { switchedRole: any } {
  const backend = { switchedRole: null as any };
  server.use(
    rest.post('http://localhost/v1/me/role', (req, res, ctx) => {
      backend.switchedRole = req.body;
      return res(
        ctx.json({ access_token: 'new-access-token', refresh_token: 'new-refresh-token' }),
      );
    }),
  );
  return backend;
}

export function rolesBackend(
  server: SetupServer,
  roles: Role[] = [
    {
      type: 'PERSON',
      code: mockUser.personalCode,
      name: `${mockUser.firstName} ${mockUser.lastName}`,
    },
  ],
): void {
  server.use(rest.get('http://localhost/v1/me/roles', (req, res, ctx) => res(ctx.json(roles))));
}

export function pendingOnboardingsBackend(
  server: SetupServer,
  pendingOnboardings: { type: 'PERSON' | 'LEGAL_ENTITY'; code: string; name: string }[] = [],
): void {
  server.use(
    rest.get('http://localhost/v1/me/pending-onboardings', (req, res, ctx) =>
      res(ctx.json(pendingOnboardings)),
    ),
  );
}

export function contributionsBackend(server: SetupServer): void {
  server.use(rest.get('http://localhost/v1/contributions', (req, res, ctx) => res(ctx.json([]))));
}

export function savingsFundOnboardingStatusBackend(
  server: SetupServer,
  status: string | null = null,
): void {
  server.use(
    rest.get('http://localhost/v1/savings/onboarding/status', (req, res, ctx) =>
      res(ctx.json({ status })),
    ),
  );
}

export function savingsFundPersonOnboardingStatusBackend(
  server: SetupServer,
  status: string | null = null,
): void {
  server.use(
    rest.get('http://localhost/v1/savings/onboarding/status/person', (req, res, ctx) =>
      res(ctx.json({ status })),
    ),
  );
}

export const neverAnswer = (): Promise<never> => new Promise(() => {});

export function delayedSavingsFundPersonOnboardingStatusBackend(server: SetupServer): void {
  server.use(rest.get('http://localhost/v1/savings/onboarding/status/person', neverAnswer));
}

export function failingKycIdentityBackend(server: SetupServer): void {
  server.use(
    rest.get('http://localhost/v1/kyc/identity', (req, res, ctx) =>
      res(ctx.status(500), ctx.json({})),
    ),
  );
}

export function savingsFundOnboardingSurveyBackend(
  server: SetupServer,
  captureBody?: (body: { answers: { type: string }[] }) => void,
): void {
  server.use(
    rest.post('http://localhost/v1/kyc/surveys', (req, res, ctx) => {
      captureBody?.(req.body as { answers: { type: string }[] });
      return res(ctx.status(200));
    }),
  );
}

export function eligibleChildrenBackend(
  server: SetupServer,
  children: {
    personalCode: string;
    firstName?: string;
    lastName?: string;
    hasBeenOnboarded?: boolean;
  }[] = [],
): void {
  server.use(
    rest.get('http://localhost/v1/me/children', (req, res, ctx) => res(ctx.json(children))),
  );
}

export function createChildBackend(
  server: SetupServer,
  response: {
    status: 'VERIFIED' | 'UNDER_REVIEW';
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
    address?: unknown;
  } = {
    status: 'VERIFIED',
    firstName: 'Mammu',
    lastName: 'Maasikas',
    dateOfBirth: '2015-09-07',
    address: { countryCode: 'EE', street: 'Pärnu mnt 10', city: 'Tallinn', postalCode: '10141' },
  },
): { createdWith: unknown } {
  const backend = { createdWith: null as unknown };
  server.use(
    rest.post('http://localhost/v1/me/children', (req, res, ctx) => {
      backend.createdWith = req.body;
      const httpStatus = response.status === 'VERIFIED' ? 200 : 202;
      return res(ctx.status(httpStatus), ctx.json(response));
    }),
  );
  return backend;
}

export function kycIdentityBackend(
  server: SetupServer,
  identity: KycIdentity = {
    email: mockUser.email,
    phoneNumber: mockUser.phoneNumber,
    complete: false,
  },
): void {
  server.use(
    rest.get('http://localhost/v1/kyc/identity', (req, res, ctx) => res(ctx.json(identity))),
  );
}

export function hackathonRegistrationBackend(
  server: SetupServer,
  registration: HackathonRegistration = {
    registered: false,
    open: true,
    deadline: '2026-10-05T20:59:59Z',
    email: mockUser.email,
    phoneNumber: mockUser.phoneNumber,
    role: null,
    skills: [],
    otherSkills: null,
    challenges: [],
    participation: null,
    idea: null,
    linkedinUrl: null,
    tshirtColor: null,
    tshirtSize: null,
    termsAccepted: false,
  },
): { registrations: HackathonRegistrationCommand[] } {
  const backend = { registrations: [] as HackathonRegistrationCommand[] };
  let current = registration;
  server.use(
    rest.get('http://localhost/v1/hackathon-registration', (req, res, ctx) =>
      res(ctx.json(current)),
    ),
    rest.post(
      'http://localhost/v1/hackathon-registration',
      (req: RestRequest<HackathonRegistrationCommand>, res, ctx) => {
        backend.registrations.push(req.body);
        current = { ...current, ...req.body, registered: true };
        return res(ctx.json(current));
      },
    ),
  );
  return backend;
}

export function hackathonIdeasBackend(
  server: SetupServer,
  ideas: HackathonIdeas = {
    open: true,
    deadline: '2026-09-30T20:59:59Z',
    registered: false,
    ideas: [],
  },
): { submitted: HackathonIdeaCommand[] } {
  const backend = { submitted: [] as HackathonIdeaCommand[] };
  let current = ideas;
  server.use(
    rest.get('http://localhost/v1/hackathon-ideas', (req, res, ctx) => res(ctx.json(current))),
    rest.post(
      'http://localhost/v1/hackathon-ideas',
      (req: RestRequest<HackathonIdeaCommand>, res, ctx) => {
        backend.submitted.push(req.body);
        const idea: HackathonIdea = {
          ...req.body,
          id: current.ideas.length + 1,
          createdTime: '2026-09-15T10:00:00Z',
        };
        current = { ...current, registered: true, ideas: [...current.ideas, idea] };
        return res(ctx.json(idea));
      },
    ),
  );
  return backend;
}

export function savingsAccountStatementBackend(
  server: SetupServer,
  statement: FundBalance | null = null,
): void {
  server.use(
    rest.get('http://localhost/v1/savings-account-statement', (req, res, ctx) =>
      res(ctx.json(statement)),
    ),
  );
}

export function businessRegistryBackend(server: SetupServer, data: unknown[] = []): void {
  server.use(
    rest.get('https://ariregister.rik.ee/est/api/autocomplete', (_req, res, ctx) =>
      res(ctx.json({ data })),
    ),
  );
}

export function companyValidationBackend(server: SetupServer): void {
  server.use(
    rest.get('http://localhost/v1/kyb/surveys/initial-validation', (_req, res, ctx) =>
      res(ctx.json(mockValidatedCompany)),
    ),
  );
}

export function nudgeBackend(
  server: SetupServer,
  decision: NudgeDecision = { key: 'NONE', tag: 'nudge_none' },
): void {
  server.use(
    rest.get('http://localhost/v1/me/nudge', (req, res, ctx) =>
      req.url.searchParams.get('context')
        ? res(ctx.json(decision))
        : res(ctx.status(400), ctx.json({ errors: [{ code: 'context.missing' }] })),
    ),
  );
}

export function paymentRateRedirectBackend(
  server: SetupServer,
  decision: PaymentRateRedirect = { redirect: false },
): { count: () => number; dismissals: () => number } {
  let count = 0;
  let dismissals = 0;
  server.use(
    rest.post('http://localhost/v1/me/payment-rate-redirect/dismissal', (req, res, ctx) => {
      dismissals += 1;
      return res(ctx.status(204));
    }),
    rest.post('http://localhost/v1/me/payment-rate-redirect', (req, res, ctx) => {
      count += 1;
      return res(ctx.json(decision));
    }),
  );
  return { count: () => count, dismissals: () => dismissals };
}

export function recurringPaymentConfirmationBackend(
  server: SetupServer,
  status = 204,
): () => number {
  let confirmations = 0;
  server.use(
    rest.post(
      'http://localhost/v1/me/third-pillar/recurring-payment-confirmations',
      (req, res, ctx) => {
        confirmations += 1;
        return res(ctx.status(status));
      },
    ),
  );
  return () => confirmations;
}

export function thirdPillarPaymentReminderBackend(server: SetupServer): () => number {
  let cancellations = 0;
  server.use(
    rest.post(
      'http://localhost/v1/third-pillar-payment-reminders/cancellations',
      (req, res, ctx) => {
        cancellations += 1;
        return res(ctx.json({ cancelledCount: 1 }));
      },
    ),
  );
  return () => cancellations;
}

export function myGiftsBackend(server: SetupServer, gifts: ReceivedGift[] = []): void {
  server.use(
    rest.get('http://localhost/v1/savings-fund/gifts', (req, res, ctx) => res(ctx.json(gifts))),
  );
}

export function thirdPillarTaxHeadroomBackend(
  server: SetupServer,
  headroom: ThirdPillarTaxHeadroom | null = null,
): void {
  server.use(
    rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
      headroom ? res(ctx.json(headroom)) : res(ctx.status(204)),
    ),
  );
}

export function taxDataConsentBackend(
  server: SetupServer,
  headroomOnceApproved: ThirdPillarTaxHeadroom,
  consentStatus: TaxDataConsentStatus = 'AWAITING_SIGNATURE',
): { consentApproved: () => boolean } {
  let consentApproved = false;
  server.use(
    rest.post('http://localhost/v1/tax-data-consents', (req, res, ctx) => {
      consentApproved = consentStatus === 'APPROVED';
      return res(ctx.json({ id: 1, status: consentStatus }));
    }),
    rest.get('http://localhost/v1/tax-data-consents/1/document', (req, res, ctx) =>
      res(ctx.set('Content-Type', 'application/pdf'), ctx.body('%PDF')),
    ),
    rest.get('http://localhost/v1/third-pillar/tax-headroom', (req, res, ctx) =>
      consentApproved ? res(ctx.json(headroomOnceApproved)) : res(ctx.status(204)),
    ),
  );
  if (consentStatus === 'APPROVED') {
    return { consentApproved: () => consentApproved };
  }
  server.use(
    rest.put('http://localhost/v1/tax-data-consents/1/signature/smart-id', (req, res, ctx) =>
      res(ctx.json(getMobileSignatureResponse())),
    ),
    rest.get(
      'http://localhost/v1/tax-data-consents/1/signature/smart-id/status',
      (req, res, ctx) => {
        consentApproved = true;
        return res(ctx.json(getMobileSignatureStatusResponse('SIGNATURE')));
      },
    ),
  );
  return { consentApproved: () => consentApproved };
}

export function expectedIncomeCorrectionBackend(
  server: SetupServer,
  correctedHeadroom: ThirdPillarTaxHeadroom,
): () => { month: string; amount: number }[] {
  const corrections: { month: string; amount: number }[] = [];
  server.use(
    rest.put(
      'http://localhost/v1/third-pillar/tax-headroom/expected-income/:month',
      (req, res, ctx) => {
        corrections.push({
          month: String(req.params.month),
          amount: (req.body as { amount: number }).amount,
        });
        return res(ctx.json(correctedHeadroom));
      },
    ),
  );
  return () => corrections;
}

export function yearlyIncomeBackend(
  server: SetupServer,
  recalculatedHeadroom: ThirdPillarTaxHeadroom,
): () => number[] {
  const yearlyIncomes: number[] = [];
  server.use(
    rest.put('http://localhost/v1/third-pillar/tax-headroom/yearly-income', (req, res, ctx) => {
      yearlyIncomes.push((req.body as { amount: number }).amount);
      return res(ctx.json(recalculatedHeadroom));
    }),
  );
  return () => yearlyIncomes;
}

export function trackedEventsBackend(server: SetupServer): void {
  server.use(rest.post('http://localhost/v1/t', (req, res, ctx) => res(ctx.json({}))));
}

type TkfDocumentFields = Record<string, string | false>;

export const TKF_DOCUMENT_FIELDS: TkfDocumentFields = {
  terms_file:
    'https://tuleva.ee/wp-content/uploads/2026/08/TKF100-Tingimused-kehtivad-alates-18.09.2026.pdf',
  prospectus_file:
    'https://tuleva.ee/wp-content/uploads/2026/09/TKF100-Prospekt-alates-29.10.2026.pdf',
  key_investor_info_file:
    'https://tuleva.ee/wp-content/uploads/2026/10/TKF100-Pohiteave-kehtib-alates-29.10.2026.pdf',
};

export function tkfDocumentsBackend(
  server: SetupServer,
  fields: TkfDocumentFields | false | readonly [] | string = TKF_DOCUMENT_FIELDS,
): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res, ctx) => {
      const asksForTheFundPageAsUrls =
        req.url.searchParams.get('slug') === 'tuleva-taiendav-kogumisfond-dokumendid' &&
        req.url.searchParams.get('acf_format') === 'standard';
      if (!asksForTheFundPageAsUrls || req.headers.has('authorization')) {
        return res(ctx.status(400));
      }
      return res(ctx.json([{ acf: fields }]));
    }),
  );
}

export function failingTkfDocumentsBackend(server: SetupServer): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res, ctx) => res(ctx.status(500))),
  );
}

export function unresponsiveTkfDocumentsBackend(server: SetupServer): void {
  server.use(rest.get('https://tuleva.ee/wp-json/wp/v2/pages', () => new Promise<never>(() => {})));
}

export function unreachableTkfDocumentsBackend(server: SetupServer): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res) =>
      res.networkError('Failed to connect'),
    ),
  );
}

export function heldTkfDocumentsBackend(
  server: SetupServer,
  fields: TkfDocumentFields,
): { arrived: Promise<void>; answer: () => void } {
  let readArrived = () => {};
  const arrived = new Promise<void>((resolve) => {
    readArrived = resolve;
  });
  let answerTheHeldRead = () => {};
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', async (req, res, ctx) => {
      await new Promise<void>((resolve) => {
        answerTheHeldRead = resolve;
        readArrived();
      });
      return res(ctx.json([{ acf: fields }]));
    }),
  );
  return { arrived, answer: () => answerTheHeldRead() };
}

export function missingTkfDocumentsPageBackend(server: SetupServer): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res, ctx) => res(ctx.json([]))),
  );
}

export function nonListTkfDocumentsBackend(server: SetupServer): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res, ctx) => res(ctx.json({}))),
  );
}

export function unreadableTkfDocumentsBackend(server: SetupServer): void {
  server.use(
    rest.get('https://tuleva.ee/wp-json/wp/v2/pages', (req, res, ctx) =>
      res(ctx.text('<html></html>')),
    ),
  );
}

const TEST_BACKENDS = {
  cancellation: cancellationBackend,
  trackedEvents: trackedEventsBackend,
  mandatePreview: mandatePreviewBackend,
  smartIdMandateSigning: smartIdMandateSigningBackend,
  smartIdMandateBatchSigning: smartIdMandateBatchSigningBackend,
  smartIdAuthentication: smartIdAuthenticationBackend,
  mobileIdAuthentication: mobileIdAuthenticationBackend,
  partnerAuthentication: partnerAuthenticationBackend,
  user: userBackend,
  userConversion: userConversionBackend,
  amlChecks: amlChecksBackend,
  pensionAccountStatement: pensionAccountStatementBackend,
  secondPillarAssets: secondPillarAssetsBackend,
  funds: (server: SetupServer) => fundsBackend(server),
  secondPillarNavHistories: (server: SetupServer) => secondPillarNavHistoriesBackend(server),
  worldMarketReturns: (server: SetupServer) => worldMarketReturnsBackend(server),
  returns: returnsBackend,
  userCapital: userCapitalBackend,
  applications: applicationsBackend,
  transactions: transactionsBackend,
  portfolio: portfolioBackend,
  paymentLink: paymentLinkBackend,
  secondPillarPaymentRate: secondPillarPaymentRateBackend,
  withdrawalsEligibility: withdrawalsEligibilityBackend,
  fundPensionStatus: fundPensionStatusBackend,
  capitalEvents: capitalEventsBackend,
  mandateDeadlines: mandateDeadlinesBackend,
  mandateBatch: mandateBatchBackend,
  mandates: mandatesBackend,
  memberCapitalListings: memberCapitalListingsBackend,
  capitalTransferContract: capitalTransferContractBackend,
  memberLookup: memberLookupBackend,
  roles: rolesBackend,
  pendingOnboardings: pendingOnboardingsBackend,
  connectedApps: (server: SetupServer) => connectedAppsBackend(server, []),
  switchRole: switchRoleBackend,
  contributions: contributionsBackend,
  businessRegistry: businessRegistryBackend,
  companyValidation: companyValidationBackend,
  kycIdentity: kycIdentityBackend,
  savingsFundOnboardingStatus: savingsFundOnboardingStatusBackend,
  savingsFundPersonOnboardingStatus: savingsFundPersonOnboardingStatusBackend,
  hackathonRegistration: hackathonRegistrationBackend,
  hackathonIdeas: hackathonIdeasBackend,
  nudge: nudgeBackend,
  paymentRateRedirect: paymentRateRedirectBackend,
  recurringPaymentConfirmation: recurringPaymentConfirmationBackend,
  thirdPillarPaymentReminder: thirdPillarPaymentReminderBackend,
  myGifts: myGiftsBackend,
  tkfDocuments: tkfDocumentsBackend,
  thirdPillarTaxHeadroom: thirdPillarTaxHeadroomBackend,
} as const;

export type TestBackendName = keyof typeof TEST_BACKENDS;

type LoginRefusal = 'newerLoginRequired' | 'tokenRejected' | 'tokenUnusable';

function carriesALoginTime(authorization: string | null): boolean {
  try {
    return Boolean(parseJwt((authorization ?? '').replace('Bearer ', '')).attributes.authTime);
  } catch (error) {
    return false;
  }
}

export function connectBackend(
  server: SetupServer,
  options: {
    requestFound?: boolean;
    refuseTheFirstLogin?: LoginRefusal;
    createdAt?: string;
    expiresAt?: string;
    scopes?: string[];
  } = {},
): {
  expire: () => void;
  failTheNextAnswer: () => void;
  failTheNextLookup: () => void;
  denials: () => number;
  approvals: () => number;
} {
  let requestFound = options.requestFound !== false;
  let failsTheNextAnswer = false;
  let failsTheNextLookup = false;
  let denials = 0;
  let approvals = 0;
  const forbiddenWithoutAReason = (req: RestRequest, res: ResponseComposition, ctx: RestContext) =>
    res(
      ctx.status(403),
      ctx.json({
        timestamp: new Date().toISOString(),
        status: 403,
        error: 'Forbidden',
        path: req.url.pathname,
      }),
    );
  let loginRefusal = options.refuseTheFirstLogin ?? null;
  const requestNotFound = (res: ResponseComposition, ctx: RestContext) =>
    res(ctx.status(404), ctx.json(connectRequestNotFoundResponse));
  const refusals: Record<LoginRefusal, (res: ResponseComposition, ctx: RestContext) => any> = {
    newerLoginRequired: (res, ctx) => res(ctx.status(403), ctx.json(connectLoginRequiredResponse)),
    tokenRejected: (res, ctx) => res(ctx.status(401), ctx.json(authErrorResponse)),
    tokenUnusable: (res, ctx) =>
      res(ctx.status(403), ctx.json({ status: 403, error: 'Forbidden' })),
  };

  server.use(
    rest.get('http://localhost/v1/connect/:requestId', (req, res, ctx) => {
      if (failsTheNextLookup) {
        failsTheNextLookup = false;
        return res(ctx.status(503), ctx.json({}));
      }
      const tenMinutesFromNow = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      return requestFound
        ? res(
            ctx.status(200),
            ctx.json({
              ...connectRequestResponse,
              scopes: options.scopes ?? connectRequestResponse.scopes,
              createdAt: options.createdAt ?? new Date().toISOString(),
              expiresAt: options.expiresAt ?? tenMinutesFromNow,
            }),
          )
        : requestNotFound(res, ctx);
    }),
    rest.post('http://localhost/v1/connect/:requestId/approve', (req, res, ctx) => {
      approvals += 1;
      if (!requestFound) {
        return requestNotFound(res, ctx);
      }
      if (!carriesALoginTime(req.headers.get('Authorization'))) {
        return forbiddenWithoutAReason(req, res, ctx);
      }
      if (failsTheNextAnswer) {
        failsTheNextAnswer = false;
        return res(ctx.status(500), ctx.json({}));
      }
      if (loginRefusal) {
        const refuse = refusals[loginRefusal];
        loginRefusal = null;
        return refuse(res, ctx);
      }
      return res(ctx.status(200), ctx.json(connectApprovalResponse));
    }),
    rest.post('http://localhost/v1/connect/:requestId/deny', (req, res, ctx) => {
      denials += 1;
      if (!requestFound) {
        return requestNotFound(res, ctx);
      }
      if (failsTheNextAnswer) {
        failsTheNextAnswer = false;
        return res(ctx.status(500), ctx.json({}));
      }
      return res(ctx.status(200), ctx.json(connectDenialResponse));
    }),
  );
  return {
    expire: () => {
      requestFound = false;
    },
    failTheNextAnswer: () => {
      failsTheNextAnswer = true;
    },
    failTheNextLookup: () => {
      failsTheNextLookup = true;
    },
    denials: () => denials,
    approvals: () => approvals,
  };
}

export function connectedAppsBackend(
  server: SetupServer,
  apps: ConnectedApp[] = connectedAppsResponse,
): {
  failTheNextListing: () => void;
  holdTheNextListing: () => () => void;
  listingsAskedFor: () => number;
  listingsAnswered: () => number;
  answerTheNextRevocationWith: (status: number) => void;
  holdTheRevocations: () => () => void;
  revocations: () => string[];
} {
  const revoked: string[] = [];
  let failsTheNextListing = false;
  let nextListingLetThrough: Promise<void> = Promise.resolve();
  let listingsAskedFor = 0;
  let listingsAnswered = 0;
  let nextRevocationStatus: number | null = null;
  let revocationsLetThrough: Promise<void> = Promise.resolve();
  const heldUntilLetThrough = () => {
    let letThrough = () => {};
    const held = new Promise<void>((resolve) => {
      letThrough = resolve;
    });
    return { held, letThrough };
  };
  server.use(
    rest.get('http://localhost/v1/me/connected-apps', async (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json({}));
      }
      listingsAskedFor += 1;
      if (failsTheNextListing) {
        failsTheNextListing = false;
        return res(ctx.status(500), ctx.json({}));
      }
      const listed = apps.filter(({ id }) => !revoked.includes(id));
      const letThrough = nextListingLetThrough;
      nextListingLetThrough = Promise.resolve();
      await letThrough;
      listingsAnswered += 1;
      return res(ctx.json(listed));
    }),
    rest.delete('http://localhost/v1/me/connected-apps/:id', async (req, res, ctx) => {
      if (req.headers.get('Authorization') !== 'Bearer an access token') {
        return res(ctx.status(401), ctx.json({}));
      }
      await revocationsLetThrough;
      const status = nextRevocationStatus;
      nextRevocationStatus = null;
      if (status !== null) {
        return res(ctx.status(status), ctx.json({}));
      }
      revoked.push(req.params.id as string);
      return res(ctx.status(204));
    }),
  );
  return {
    failTheNextListing: () => {
      failsTheNextListing = true;
    },
    holdTheNextListing: () => {
      const { held, letThrough } = heldUntilLetThrough();
      nextListingLetThrough = held;
      return letThrough;
    },
    listingsAskedFor: () => listingsAskedFor,
    listingsAnswered: () => listingsAnswered,
    answerTheNextRevocationWith: (status) => {
      nextRevocationStatus = status;
    },
    holdTheRevocations: () => {
      const { held, letThrough } = heldUntilLetThrough();
      revocationsLetThrough = held;
      return letThrough;
    },
    revocations: () => revoked,
  };
}

export function useTestBackends(server: SetupServer) {
  return useTestBackendsExcept(server, []);
}

export function useTestBackendsExcept(server: SetupServer, backendsToExclude: TestBackendName[]) {
  const testBackendsToUse = Object.keys(TEST_BACKENDS)
    .filter((name) => !backendsToExclude.includes(name as TestBackendName))
    .map((name) => TEST_BACKENDS[name as TestBackendName]);

  testBackendsToUse.forEach((backend) => backend(server));
}
