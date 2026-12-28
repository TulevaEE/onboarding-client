import config from 'react-global-configuration';
import {
  authenticateWithIdCardWebEid,
  authenticateWithMobileId,
  isMobileIdNumberRemembered,
  completeSmartIdCallback,
  createAmlCheck,
  createApplicationCancellation,
  createTrackedEvent,
  downloadMandatePreviewWithId,
  downloadMandateWithId,
  getCapitalRowsWithToken,
  getContributions,
  getFunds,
  getIdCardSignatureStatus,
  getMandateDeadlines,
  getNudge,
  postPaymentRateRedirect,
  getMissingAmlChecks,
  getMobileIdSignatureChallengeCode,
  getMobileIdSignatureStatus,
  getMobileIdTokens,
  getPaymentLink,
  getPendingApplications,
  getRejoinPermission,
  getSavingsFundBalance,
  getSmartIdQrCodeLink,
  getSmartIdSignatureChallengeCode,
  getSmartIdSignatureStatus,
  getSmartIdTokens,
  getSourceFunds,
  getTokensWithGrantType,
  getTransactions,
  getUserConversionWithToken,
  getUserWithToken,
  logout,
  persistIdCardSignature,
  redirectToPayment,
  saveMandateWithAuthentication,
  forgetRememberedMobileIdPerson,
  forgetRememberedSmartIdAccount,
  getRememberedMobileIdPerson,
  getRememberedSmartIdAccount,
  startRememberedMobileIdLogin,
  startIdCardSignature,
  startSmartIdLogin,
  updateUserWithToken,
} from './api';
import * as http from './http';
import {
  AmlCheck,
  Application,
  CancellationMandate,
  CapitalRow,
  Fund,
  LoginMethod,
  MandateDeadlines,
  Payment,
  PaymentLink,
  ThirdPillarContribution,
  Transaction,
  User,
  UserConversion,
} from './apiModels';
import { writeMockModeConfiguration } from './requestMocker';
import { mandateDeadlinesProfiles } from './requestMocker/profiles/mandateDeadlines';
import { nudgeProfiles } from './requestMocker/profiles/nudge';
import { paymentRateRedirectProfiles } from './requestMocker/profiles/paymentRateRedirect';
import { rejoinPermissionProfiles } from './requestMocker/profiles/rejoinPermission';

import * as authenticationManager from './authenticationManager';
import Mock = jest.Mock;

jest.mock('./http');
jest.mock('./authenticationManager', () => {
  const getAuthentication = jest.fn();
  return {
    getAuthentication,
    remove: jest.fn(),
    isLoggedInThroughPartner: () => getAuthentication()?.loginMethod === 'PARTNER',
  };
});

const mockWebEidAuthenticate = jest.fn();
jest.mock('@web-eid/web-eid-library', () => ({
  authenticate: (...args: unknown[]) => mockWebEidAuthenticate(...args),
}));

const mockHttp = http as jest.Mocked<typeof http>;

describe('API calls', () => {
  const mockAuthenticationUpdate = jest.fn();
  const mockAuthenticationRemove = jest.fn();
  beforeEach(() => {
    config.set({}, { freeze: false, assign: false });
    jest.clearAllMocks();
    (authenticationManager.getAuthentication as Mock).mockReturnValue({
      update: mockAuthenticationUpdate,
      remove: mockAuthenticationRemove,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.resetModules();
  });

  describe('authenticateWithIdCardWebEid', () => {
    const challengeCode = 'test-challenge-nonce';
    const mockAuthToken = {
      unverifiedCertificate: 'cert-data',
      algorithm: 'RS256',
      signature: 'signature-data',
      format: 'web-eid:1.0',
    };
    const expectedTokens = { accessToken: 'access-token', refreshToken: 'refresh-token' };

    it('should authenticate using Web eID successfully', async () => {
      mockHttp.post.mockResolvedValueOnce({ challengeCode });
      mockWebEidAuthenticate.mockResolvedValueOnce(mockAuthToken);
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: expectedTokens.accessToken,
        refresh_token: expectedTokens.refreshToken,
      });

      const result = await authenticateWithIdCardWebEid({ lang: 'et' });

      expect(mockHttp.post).toHaveBeenCalledWith('/authenticate', { type: 'ID_CARD' });
      expect(mockWebEidAuthenticate).toHaveBeenCalledWith(challengeCode, { lang: 'et' });
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        expect.objectContaining({
          grant_type: 'ID_CARD',
          authenticationHash: JSON.stringify(mockAuthToken),
        }),
        expect.any(Object),
        expect.any(Object),
      );
      expect(result).toEqual(expectedTokens);
    });

    it('should throw error when tokens are not returned', async () => {
      mockHttp.post.mockResolvedValueOnce({ challengeCode });
      mockWebEidAuthenticate.mockResolvedValueOnce(mockAuthToken);
      mockHttp.postForm.mockRejectedValueOnce({ error: 'AUTHENTICATION_NOT_COMPLETE' });

      await expect(authenticateWithIdCardWebEid({ lang: 'en' })).rejects.toThrow(
        'Authentication failed',
      );
    });
  });

  describe('logout', () => {
    it('should successfully logout the user', async () => {
      mockHttp.getWithAuthentication.mockResolvedValueOnce(undefined);

      await logout();

      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/logout', {});
      expect(mockAuthenticationRemove).toHaveBeenCalled();
    });
  });

  describe('getMobileIdTokens', () => {
    it('should retrieve mobile ID tokens successfully', async () => {
      const expectedToken = { accessToken: 'access-token', refreshToken: 'refresh-token' };
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: expectedToken.accessToken,
        refresh_token: expectedToken.refreshToken,
      });

      const token = await getMobileIdTokens();

      expect(token).toEqual(expectedToken);
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        expect.any(Object),
        expect.any(Object),
        expect.any(Object),
      );
      expect(mockAuthenticationUpdate).toHaveBeenCalledWith({
        accessToken: expectedToken.accessToken,
        refreshToken: expectedToken.refreshToken,
        loginMethod: 'MOBILE_ID',
        signingMethod: 'MOBILE_ID',
      });
    });
  });

  describe('getSmartIdTokens', () => {
    it('redeems the login with the authentication hash of the session it started', async () => {
      const expectedToken = { accessToken: 'access-token', refreshToken: 'refresh-token' };
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: expectedToken.accessToken,
        refresh_token: expectedToken.refreshToken,
      });

      const token = await getSmartIdTokens('an-authentication-hash');

      expect(token).toEqual(expectedToken);
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        {
          grant_type: 'SMART_ID',
          client_id: 'onboarding-client',
          authenticationHash: 'an-authentication-hash',
        },
        expect.any(Object),
        expect.any(Object),
      );
      expect(mockAuthenticationUpdate).toHaveBeenCalledWith({
        accessToken: expectedToken.accessToken,
        refreshToken: expectedToken.refreshToken,
        loginMethod: 'SMART_ID',
        signingMethod: 'SMART_ID',
      });
    });

    it('should forward the abort signal to the token request', async () => {
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
      });
      const controller = new AbortController();

      await getSmartIdTokens('an-authentication-hash', { signal: controller.signal });

      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        expect.any(Object),
        expect.any(Object),
        { signal: controller.signal },
      );
    });
  });

  describe('startSmartIdLogin', () => {
    it('starts a device link session in the given language', async () => {
      const web2AppLink = 'https://smart-id.com/device-link/?deviceLinkType=Web2App';
      const start = {
        flow: 'DEVICE_LINK',
        web2AppLink,
        verificationCode: null,
        authenticationHash: 'an-authentication-hash',
      };
      mockHttp.post.mockResolvedValueOnce(start);

      expect(await startSmartIdLogin('en')).toEqual(start);
      expect(mockHttp.post).toHaveBeenCalledWith('/v1/smart-id/login', {
        flow: 'DEVICE_LINK',
        language: 'en',
        rememberMe: false,
      });
    });

    it('asks to remember the browser when the person chose so for a device link session', async () => {
      mockHttp.post.mockResolvedValueOnce({});

      await startSmartIdLogin('et', 'DEVICE_LINK', true);

      expect(mockHttp.post).toHaveBeenCalledWith('/v1/smart-id/login', {
        flow: 'DEVICE_LINK',
        language: 'et',
        rememberMe: true,
      });
    });

    it('carries the page the login started from in a device link session, so the callback can return there', async () => {
      mockHttp.post.mockResolvedValueOnce({});

      await startSmartIdLogin('et', 'DEVICE_LINK', false, '/capital/listings/42');

      expect(mockHttp.post).toHaveBeenCalledWith('/v1/smart-id/login', {
        flow: 'DEVICE_LINK',
        language: 'et',
        rememberMe: false,
        returnPath: '/capital/listings/42',
      });
    });

    it('starts a push notification session for the remembered account', async () => {
      const start = {
        flow: 'NOTIFICATION',
        web2AppLink: null,
        verificationCode: '1234',
        authenticationHash: 'an-authentication-hash',
      };
      mockHttp.post.mockResolvedValueOnce(start);

      expect(await startSmartIdLogin('et', 'NOTIFICATION')).toEqual(start);
      expect(mockHttp.post).toHaveBeenCalledWith('/v1/smart-id/login', {
        flow: 'NOTIFICATION',
        language: 'et',
      });
    });

    it('propagates a failure to start the session', async () => {
      const error = { status: 401, body: { errors: [{ code: 'smart.id.technical.error' }] } };
      mockHttp.post.mockRejectedValueOnce(error);

      await expect(startSmartIdLogin('et')).rejects.toEqual(error);
    });
  });

  describe('getRememberedSmartIdAccount', () => {
    it('returns the account the browser is remembered for', async () => {
      const account = { firstName: 'Mari', lastName: 'Maasikas' };
      mockHttp.get.mockResolvedValueOnce(account);

      expect(await getRememberedSmartIdAccount()).toEqual(account);
      expect(mockHttp.get).toHaveBeenCalledWith('/v1/smart-id/login/remembered-account');
    });

    it.each([[undefined], [null], ['']])(
      'returns null when the browser has no remembered account: %p',
      async (noContent) => {
        mockHttp.get.mockResolvedValueOnce(noContent);

        expect(await getRememberedSmartIdAccount()).toBeNull();
      },
    );
  });

  describe('forgetRememberedSmartIdAccount', () => {
    it('deletes the remembered account cookie', async () => {
      mockHttp.deleteRequest.mockResolvedValueOnce(undefined);

      await forgetRememberedSmartIdAccount();

      expect(mockHttp.deleteRequest).toHaveBeenCalledWith('/v1/smart-id/login/remembered-account');
    });
  });

  describe('getRememberedMobileIdPerson', () => {
    it('returns the first name of the person the browser remembers for Mobile-ID', async () => {
      mockHttp.get.mockResolvedValueOnce({ firstName: 'Aadu' });

      expect(await getRememberedMobileIdPerson()).toEqual({ firstName: 'Aadu' });
      expect(mockHttp.get).toHaveBeenCalledWith('/v1/mobile-id/login/remembered-person');
    });

    it.each([[undefined], [null], ['']])(
      'returns null when the browser remembers nobody for Mobile-ID: %p',
      async (noContent) => {
        mockHttp.get.mockResolvedValueOnce(noContent);

        expect(await getRememberedMobileIdPerson()).toBeNull();
      },
    );
  });

  describe('startRememberedMobileIdLogin', () => {
    it("starts the remembered person's Mobile-ID login and returns its challenge code", async () => {
      mockHttp.post.mockResolvedValueOnce({ challengeCode: '4321' });

      expect(await startRememberedMobileIdLogin()).toBe('4321');
      expect(mockHttp.post).toHaveBeenCalledWith('/v1/mobile-id/login/remembered-person');
    });
  });

  describe('forgetRememberedMobileIdPerson', () => {
    it('forgets the person the browser remembers for Mobile-ID', async () => {
      mockHttp.deleteRequest.mockResolvedValueOnce(undefined);

      await forgetRememberedMobileIdPerson();

      expect(mockHttp.deleteRequest).toHaveBeenCalledWith('/v1/mobile-id/login/remembered-person');
    });
  });

  describe('getSmartIdQrCodeLink', () => {
    it('retrieves the current device link of the running session', async () => {
      const deviceLink = 'https://smart-id.com/device-link/?deviceLinkType=QR&elapsedSeconds=7';
      mockHttp.get.mockResolvedValueOnce({ deviceLink });

      const qrCode = await getSmartIdQrCodeLink();

      expect(qrCode).toEqual({ deviceLink });
      expect(mockHttp.get).toHaveBeenCalledWith('/v1/smart-id/login/qr-code');
    });

    it('propagates a missing session error', async () => {
      const error = { status: 401, body: { errors: [{ code: 'auth.session.not.found' }] } };
      mockHttp.get.mockRejectedValueOnce(error);

      await expect(getSmartIdQrCodeLink()).rejects.toEqual(error);
    });
  });

  describe('completeSmartIdCallback', () => {
    const callback = {
      value: 'a-callback-value',
      sessionSecretDigest: 'a-digest',
      userChallengeVerifier: 'a-verifier',
    };

    it('posts the device link callback parameters and returns the redemption secret of the accepted callback', async () => {
      mockHttp.post.mockResolvedValueOnce({ authenticationHash: 'a-redemption-secret' });

      const authenticationHash = await completeSmartIdCallback(callback);

      expect(mockHttp.post).toHaveBeenCalledWith('/v1/smart-id/login/callback', callback);
      expect(authenticationHash).toBe('a-redemption-secret');
    });

    it('returns no redemption secret when an older backend answers the callback without a body', async () => {
      mockHttp.post.mockResolvedValueOnce('');

      const authenticationHash = await completeSmartIdCallback(callback);

      expect(authenticationHash).toBeUndefined();
    });

    it('propagates an invalid callback error', async () => {
      const error = { status: 401, body: { errors: [{ code: 'smart.id.callback.invalid' }] } };
      mockHttp.post.mockRejectedValueOnce(error);

      await expect(completeSmartIdCallback(callback)).rejects.toEqual(error);
    });
  });

  it('can authenticate with mobile id', async () => {
    const phoneNumber = '1234567';
    const personalCode = '123456789';
    const expectedChallengeCode = '1234';
    mockHttp.post.mockResolvedValueOnce({ challengeCode: expectedChallengeCode });

    const challengeCode = await authenticateWithMobileId(phoneNumber, personalCode, false);
    expect(challengeCode).toBe(expectedChallengeCode);
    expect(mockHttp.post).toHaveBeenCalledWith('/authenticate', {
      phoneNumber,
      personalCode,
      type: 'MOBILE_ID',
      rememberMe: false,
    });
  });

  it('starts a Mobile-ID login without a phone number when the service remembers it', async () => {
    mockHttp.post.mockResolvedValueOnce({ challengeCode: '1234' });

    expect(await authenticateWithMobileId('', '38001085718', true)).toBe('1234');
    expect(mockHttp.post).toHaveBeenCalledWith('/authenticate', {
      personalCode: '38001085718',
      type: 'MOBILE_ID',
      rememberMe: true,
    });
  });

  it('asks whether the service remembers a Mobile-ID number for a personal code', async () => {
    mockHttp.post.mockResolvedValueOnce({ remembered: true });
    const { signal } = new AbortController();

    expect(await isMobileIdNumberRemembered('38001085718', signal)).toBe(true);
    expect(mockHttp.post).toHaveBeenCalledWith(
      '/v1/mobile-id/login/remembered',
      { personalCode: '38001085718' },
      {},
      { signal },
    );
  });

  describe('getTokensWithGrantType', () => {
    const grantType = 'MOBILE_ID';
    const extraParameters = { phoneNumber: '1234567890' };
    const basicAuthHeader = 'Basic b25ib2FyZGluZy1jbGllbnQ6b25ib2FyZGluZy1jbGllbnQ=';

    it('successfully retrieves tokens', async () => {
      const expectedToken = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      };
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: expectedToken.accessToken,
        refresh_token: expectedToken.refreshToken,
      });

      const token = await getTokensWithGrantType(grantType, extraParameters);

      expect(token).toEqual(expectedToken);
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        {
          grant_type: grantType,
          client_id: 'onboarding-client',
          ...extraParameters,
        },
        {
          Authorization: basicAuthHeader,
        },
        expect.any(Object),
      );
      expect(mockAuthenticationUpdate).toHaveBeenCalledWith({
        accessToken: expectedToken.accessToken,
        refreshToken: expectedToken.refreshToken,
        loginMethod: grantType,
        signingMethod: grantType,
      });
    });

    it('handles AUTHENTICATION_NOT_COMPLETE error by returning null', async () => {
      mockHttp.postForm.mockRejectedValueOnce({ error: 'AUTHENTICATION_NOT_COMPLETE' });

      const token = await getTokensWithGrantType(grantType, extraParameters);
      expect(token).toBeNull();
    });

    it('propagates unexpected errors', async () => {
      const expectedError = new Error('Network error');
      mockHttp.postForm.mockRejectedValueOnce(expectedError);

      await expect(getTokensWithGrantType(grantType, extraParameters)).rejects.toThrow(
        expectedError,
      );
    });

    it('propagates other errors', async () => {
      const expectedError = new Error('Network error');
      mockHttp.postForm.mockRejectedValueOnce(expectedError);

      await expect(getTokensWithGrantType(grantType, extraParameters)).rejects.toThrow(
        expectedError,
      );
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        {
          grant_type: grantType,
          client_id: 'onboarding-client',
          ...extraParameters,
        },
        {
          Authorization: basicAuthHeader,
        },
        expect.any(Object),
      );
    });

    it.each([
      ['MOBILE_ID', { phoneNumber: '1234567890' }],
      ['SMART_ID', { personalCode: '12345678901' }],
      ['ID_CARD', {}],
    ])('retrieves tokens for %s with specific parameters', async (grant, params) => {
      const expectedToken = { accessToken: 'access-token', refreshToken: 'refresh-token' };
      mockHttp.postForm.mockResolvedValueOnce({
        access_token: expectedToken.accessToken,
        refresh_token: expectedToken.refreshToken,
      });

      const token = await getTokensWithGrantType(grant as LoginMethod, params);

      expect(token).toEqual(expectedToken);
      expect(mockHttp.postForm).toHaveBeenCalledWith(
        '/oauth/token',
        expect.objectContaining({
          grant_type: grant,
          ...params,
        }),
        expect.any(Object),
        expect.any(Object),
      );
      expect(mockAuthenticationUpdate).toHaveBeenCalledWith({
        accessToken: expectedToken.accessToken,
        refreshToken: expectedToken.refreshToken,
        loginMethod: grant,
        signingMethod: grant,
      });
    });
  });

  describe('downloadMandatePreviewWithIdAndToken', () => {
    const mandateId = '12345';
    const mockBlob = new Blob(['mock data'], { type: 'application/pdf' });

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.downloadFileWithAuthentication.mockResolvedValue(mockBlob);
    });

    it('downloads the mandate preview', async () => {
      const blob = await downloadMandatePreviewWithId(mandateId);

      expect(blob).toEqual(mockBlob);
      expect(mockHttp.downloadFileWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/file/preview`),
      );
    });
  });

  describe('downloadMandateWithIdAndToken', () => {
    const mandateId = '12345';
    const mockBlob = new Blob(['mock data'], { type: 'application/pdf' });

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.downloadFileWithAuthentication.mockResolvedValue(mockBlob);
    });

    it('downloads the mandate', async () => {
      const blob = await downloadMandateWithId(mandateId);

      expect(blob).toEqual(mockBlob);
      expect(mockHttp.downloadFileWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/file`),
      );
    });
  });

  describe('getUserWithToken', () => {
    const mockUser = {
      id: 'user-123',
      name: 'John Doe',
      email: 'john.doe@example.com',
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockUser);
    });

    it('retrieves the user', async () => {
      const user = await getUserWithToken();

      expect(user).toEqual(mockUser);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining('/v1/me'),
        undefined,
      );
    });
  });

  describe('getSourceFundsWithToken', () => {
    const mockFundBalances = [
      {
        fund: {
          fundManager: { name: 'Tuleva' },
          isin: 'EE3600109435',
          name: 'Tuleva Maailma Aktsiate Pensionifond',
          pillar: 2,
          managementFeeRate: 0.0034,
          ongoingChargesFigure: 0.0028,
        },
        value: 10285.578286,
        unavailableValue: 500,
        currency: 'EUR',
        activeContributions: false,
        contributions: 1000,
        subtractions: 50,
        profit: 300,
      },
      {
        fund: {
          fundManager: { name: 'Tuleva' },
          isin: 'EE3600109443',
          name: 'Tuleva Maailma Võlakirjade Pensionifond',
          pillar: 2,
          managementFeeRate: 0.0039,
          ongoingChargesFigure: 0.0027,
        },
        value: 9939.16235298,
        unavailableValue: 200,
        currency: 'GBP',
        activeContributions: true,
        contributions: 2000,
        subtractions: 100,
        profit: 500,
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockFundBalances);
    });

    it('retrieves and transforms source funds correctly', async () => {
      const sourceFunds = await getSourceFunds();

      expect(sourceFunds).toEqual([
        {
          isin: 'EE3600109435',
          price: 10285.578286,
          unavailablePrice: 500,
          activeFund: false,
          currency: 'EUR',
          name: 'Tuleva Maailma Aktsiate Pensionifond',
          fundManager: { name: 'Tuleva' },
          managementFeePercent: 0.34,
          pillar: 2,
          ongoingChargesFigure: 0.0028,
          contributions: 1000,
          subtractions: 50,
          profit: 300,
        },
        {
          isin: 'EE3600109443',
          price: 9939.16235298,
          unavailablePrice: 200,
          activeFund: true,
          currency: 'GBP',
          name: 'Tuleva Maailma Võlakirjade Pensionifond',
          fundManager: { name: 'Tuleva' },
          managementFeePercent: 0.39,
          pillar: 2,
          ongoingChargesFigure: 0.0027,
          contributions: 2000,
          subtractions: 100,
          profit: 500,
        },
      ]);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining('/v1/pension-account-statement'),
        {},
      );
    });
  });

  describe('saveMandateWithToken', () => {
    const mockMandate = {
      fundTransferExchanges: [],
      futureContributionFundIsin: 'EE3600001707',
      address: { countryCode: 'EE' },
    };
    const mockMandateResponse = {
      id: 'mandate-123',
      status: 'PENDING',
      details: 'Some details about the mandate',
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.postWithAuthentication.mockResolvedValue(mockMandateResponse);
    });

    it('saves the mandate with the correct parameters', async () => {
      const mandateResponse = await saveMandateWithAuthentication(mockMandate);

      expect(mandateResponse).toEqual(mockMandateResponse);
      expect(mockHttp.postWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining('/v1/mandates'),
        mockMandate,
      );
    });
  });

  describe('getMobileIdSignatureChallengeCode', () => {
    const mandateId = '12345';
    const mockResponse = {
      challengeCode: '1234',
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.putWithAuthentication.mockResolvedValue(mockResponse);
    });

    it('retrieves the mobile ID signature challenge code', async () => {
      const challengeCode = await getMobileIdSignatureChallengeCode({ entityId: mandateId });

      expect(challengeCode).toEqual(mockResponse.challengeCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/mobile-id`),
        undefined,
      );
    });

    it('retrieves the mobile ID signature challenge code for mandate batch', async () => {
      const challengeCode = await getMobileIdSignatureChallengeCode({
        entityId: mandateId,
        type: 'MANDATE_BATCH',
      });

      expect(challengeCode).toEqual(mockResponse.challengeCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/mobile-id`),
        undefined,
      );
    });
  });

  describe('getMobileIdSignatureStatus', () => {
    const mandateId = '12345';
    const mockStatusResponse = {
      statusCode: 'SIGNATURE',
      challengeCode: '1234',
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockStatusResponse);
    });

    it('retrieves the mobile ID signature status with the correct parameters', async () => {
      const statusResponse = await getMobileIdSignatureStatus({ entityId: mandateId });

      expect(statusResponse).toEqual(mockStatusResponse);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/mobile-id/status`),
        undefined,
      );
    });

    it('retrieves the mobile ID signature status with the correct parameters for mandate batch', async () => {
      const statusResponse = await getMobileIdSignatureStatus({
        entityId: mandateId,
        type: 'MANDATE_BATCH',
      });

      expect(statusResponse).toEqual(mockStatusResponse);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/mobile-id/status`),
        undefined,
      );
    });
  });

  describe('getSmartIdSignatureChallengeCode', () => {
    const mandateId = '12345';
    const mockResponse = { challengeCode: 'challenge-123' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.putWithAuthentication.mockResolvedValue(mockResponse);
    });

    it('retrieves the smart ID signature challenge code correctly', async () => {
      const challengeCode = await getSmartIdSignatureChallengeCode({ entityId: mandateId });

      expect(challengeCode).toEqual(mockResponse.challengeCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/smart-id`),
        undefined,
      );
    });

    it('retrieves the smart ID signature challenge code correctly for mandate batch', async () => {
      const challengeCode = await getSmartIdSignatureChallengeCode({
        entityId: mandateId,
        type: 'MANDATE_BATCH',
      });

      expect(challengeCode).toEqual(mockResponse.challengeCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/smart-id`),
        undefined,
      );
    });
  });

  describe('getSmartIdSignatureStatus', () => {
    const mandateId = '12345';
    const mockStatusResponse = { statusCode: 'SIGNATURE', challengeCode: '1234' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockStatusResponse);
    });

    it('retrieves the smart ID signature status correctly', async () => {
      const statusResponse = await getSmartIdSignatureStatus({ entityId: mandateId });

      expect(statusResponse).toEqual(mockStatusResponse);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/smart-id/status`),
        undefined,
      );
    });

    it('retrieves the smart ID signature status correctly for mandate batch', async () => {
      const statusResponse = await getSmartIdSignatureStatus({
        entityId: mandateId,
        type: 'MANDATE_BATCH',
      });

      expect(statusResponse).toEqual(mockStatusResponse);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/smart-id/status`),
        undefined,
      );
    });
  });

  describe('startIdCardSignature', () => {
    const mandateId = '12345';
    const certificate = 'cert-123';
    const supportedHashFunctions = ['SHA-256', 'SHA-384'];
    const mockResponse = { hash: 'hash-123', hashFunction: 'SHA-256' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.putWithAuthentication.mockResolvedValue(mockResponse);
    });

    it('starts the ID card signature with the signing certificate', async () => {
      const response = await startIdCardSignature({
        entityId: mandateId,
        certificate,
        supportedHashFunctions,
      });

      expect(response).toEqual(mockResponse);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/id-card`),
        { certificate, supportedHashFunctions },
      );
    });

    it('starts the ID card signature for a mandate batch', async () => {
      const response = await startIdCardSignature({
        entityId: mandateId,
        certificate,
        supportedHashFunctions,
        type: 'MANDATE_BATCH',
      });

      expect(response).toEqual(mockResponse);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/id-card`),
        { certificate, supportedHashFunctions },
      );
    });
  });

  describe('persistIdCardSignature', () => {
    const mandateId = '12345';
    const signature = 'signature-123';
    const mockResponse = { statusCode: 'OUTSTANDING_TRANSACTION' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.putWithAuthentication.mockResolvedValue(mockResponse);
    });

    it('persists the ID card signature and returns the processing status', async () => {
      const statusCode = await persistIdCardSignature({ entityId: mandateId, signature });

      expect(statusCode).toEqual(mockResponse.statusCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/id-card/signature`),
        { signature },
      );
    });

    it('persists the ID card signature for a mandate batch', async () => {
      const statusCode = await persistIdCardSignature({
        entityId: mandateId,
        signature,
        type: 'MANDATE_BATCH',
      });

      expect(statusCode).toEqual(mockResponse.statusCode);
      expect(mockHttp.putWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/id-card/signature`),
        { signature },
      );
    });
  });

  describe('getIdCardSignatureStatus', () => {
    const mandateId = '12345';
    const mockResponse = { statusCode: 'SIGNATURE' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockResponse);
    });

    it('retrieves the ID card signature status', async () => {
      const statusCode = await getIdCardSignatureStatus({ entityId: mandateId });

      expect(statusCode).toEqual(mockResponse.statusCode);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandates/${mandateId}/signature/id-card/status`),
        undefined,
      );
    });

    it('retrieves the ID card signature status for a mandate batch', async () => {
      const statusCode = await getIdCardSignatureStatus({
        entityId: mandateId,
        type: 'MANDATE_BATCH',
      });

      expect(statusCode).toEqual(mockResponse.statusCode);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining(`/v1/mandate-batches/${mandateId}/signature/id-card/status`),
        undefined,
      );
    });
  });

  describe('signature status validation', () => {
    const mandateId = '12345';

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('rejects a status the backend should never return when persisting', async () => {
      mockHttp.putWithAuthentication.mockResolvedValue({ statusCode: 'SOMETHING_ELSE' });

      await expect(
        persistIdCardSignature({ entityId: mandateId, signature: 'signature' }),
      ).rejects.toThrow(/SOMETHING_ELSE/);
    });

    it('rejects a status the backend should never return when polling', async () => {
      mockHttp.getWithAuthentication.mockResolvedValue({ statusCode: 'SOMETHING_ELSE' });

      await expect(getIdCardSignatureStatus({ entityId: mandateId })).rejects.toThrow(
        /SOMETHING_ELSE/,
      );
    });

    it('rejects a status the backend should never return when polling with a challenge code', async () => {
      mockHttp.getWithAuthentication.mockResolvedValue({
        statusCode: 'SOMETHING_ELSE',
        challengeCode: '1234',
      });

      await expect(getSmartIdSignatureStatus({ entityId: mandateId })).rejects.toThrow(
        /SOMETHING_ELSE/,
      );
    });
  });

  describe('updateUserWithToken', () => {
    const mockUser: User = {
      id: 1,
      personalCode: '12345678901',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phoneNumber: '1234567',
      memberNumber: 123,
      memberJoinDate: null,
      pensionAccountNumber: 'EE123',
      secondPillarPikNumber: '1234567',
      address: { countryCode: 'EE' },
      secondPillarActive: true,
      thirdPillarActive: false,
      dateOfBirth: '1980-01-01',
      age: 40,
      retirementAge: 65,
      secondPillarPaymentRates: { current: 2, pending: 4 },
      secondPillarOpenDate: '2020-01-01',
      thirdPillarInitDate: '2021-01-01',
      contactDetailsLastUpdateDate: '2024-01-01',
      role: { type: 'PERSON', code: '12345678901', name: 'Test User' },
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.patchWithAuthentication.mockResolvedValue(mockUser);
    });

    it('updates the user correctly', async () => {
      const updatedUser = await updateUserWithToken(mockUser);

      expect(updatedUser).toEqual(mockUser);
      expect(mockHttp.patchWithAuthentication).toHaveBeenCalledWith('/v1/me', mockUser);
    });

    it('updates the user and verifies returned data integrity', async () => {
      const userToUpdate = mockUser;
      const updatedUser = { ...userToUpdate, id: 'user-123' };
      mockHttp.patchWithAuthentication.mockResolvedValueOnce(updatedUser);

      const result = await updateUserWithToken(userToUpdate);
      expect(result).toEqual(updatedUser);
      expect(mockHttp.patchWithAuthentication).toHaveBeenCalledWith('/v1/me', userToUpdate);
    });
  });

  describe('getUserConversionWithToken', () => {
    const mockConversion: UserConversion = {
      secondPillar: {
        selectionComplete: true,
        selectionPartial: false,
        transfersComplete: true,
        transfersPartial: false,
        paymentComplete: true,
        pendingWithdrawal: false,
        contribution: { yearToDate: 1000, lastYear: 500, total: 1500 },
        subtraction: { yearToDate: 100, lastYear: 50, total: 150 },
        weightedAverageFee: 0.5,
      },
      thirdPillar: {
        selectionComplete: false,
        selectionPartial: true,
        transfersComplete: false,
        transfersPartial: true,
        paymentComplete: false,
        pendingWithdrawal: true,
        contribution: { yearToDate: 500, lastYear: 250, total: 750 },
        subtraction: { yearToDate: 50, lastYear: 25, total: 75 },
        weightedAverageFee: 0.3,
      },
      weightedAverageFee: 0.4,
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockConversion);
    });

    it('retrieves user conversion correctly', async () => {
      const conversion = await getUserConversionWithToken();

      expect(conversion).toEqual(mockConversion);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/me/conversion', undefined);
    });
  });

  describe('getCapitalRowsWithToken', () => {
    const mockCapital: CapitalRow[] = [
      {
        type: 'CAPITAL_PAYMENT',
        contributions: 100,
        profit: 50,
        value: 150,
        unitCount: 100,
        unitPrice: 1.5,
        currency: 'EUR',
      },
      {
        type: 'UNVESTED_WORK_COMPENSATION',
        contributions: 200,
        profit: 100,
        value: 300,
        unitCount: 200,
        unitPrice: 1.5,
        currency: 'EUR',
      },
      {
        type: 'WORK_COMPENSATION',
        contributions: 300,
        profit: 150,
        value: 450,
        unitCount: 300,
        unitPrice: 1.5,
        currency: 'EUR',
      },
      {
        type: 'MEMBERSHIP_BONUS',
        contributions: 400,
        profit: 200,
        value: 600,
        unitCount: 400,
        unitPrice: 1.5,
        currency: 'EUR',
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockCapital);
    });

    it('retrieves initial capital correctly', async () => {
      const capital = await getCapitalRowsWithToken();

      expect(capital).toEqual(mockCapital);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/me/capital', undefined);
    });
  });

  describe('createAmlCheck', () => {
    const mockAmlCheck: AmlCheck = {
      type: 'ID_DOCUMENT',
      success: true,
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.postWithAuthentication.mockResolvedValue(mockAmlCheck);
    });

    it('creates an AML check correctly', async () => {
      const amlCheck = await createAmlCheck('ID_DOCUMENT', true, {});

      expect(amlCheck).toEqual(mockAmlCheck);
      expect(mockHttp.postWithAuthentication).toHaveBeenCalledWith('/v1/amlchecks', {
        type: 'ID_DOCUMENT',
        success: true,
        metadata: {},
      });
    });
  });

  describe('getMissingAmlChecks', () => {
    const mockAmlChecks: AmlCheck[] = [{ type: 'ID_DOCUMENT', success: true }];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockAmlChecks);
    });

    it('retrieves missing AML checks correctly', async () => {
      const amlChecks = await getMissingAmlChecks();

      expect(amlChecks).toEqual(mockAmlChecks);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/amlchecks', undefined);
    });
  });

  describe('getFunds', () => {
    const mockFunds: Fund[] = [
      {
        isin: 'EE3600109435',
        name: 'Tuleva World Stocks Pension Fund',
        pillar: 2,
        managementFeeRate: 0.0034,
        ongoingChargesFigure: 0.0028,
        fundManager: { name: 'Tuleva' },
        status: 'ACTIVE',
        inceptionDate: '2017-01-01',
        nav: 1,
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockFunds);
    });

    it('retrieves funds correctly', async () => {
      const funds = await getFunds();

      expect(funds).toEqual(mockFunds);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/funds');
    });
  });

  describe('getPendingApplications', () => {
    const mockApplications: Application[] = [
      {
        id: 1,
        status: 'PENDING',
        creationTime: '2020-01-01T00:00:00Z',
        type: 'TRANSFER',
        details: {
          sourceFund: {
            nav: 1,
            isin: 'EE3600109435',
            name: 'Tuleva World Stocks Pension Fund',
            pillar: 2,
            managementFeeRate: 0.0034,
            ongoingChargesFigure: 0.0028,
            fundManager: { name: 'Tuleva' },
            status: 'ACTIVE',
            inceptionDate: '2017-01-01',
          },
          exchanges: [],
          cancellationDeadline: '2020-02-01',
        },
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockApplications);
    });

    it('retrieves pending applications correctly', async () => {
      const applications = await getPendingApplications();

      expect(applications).toEqual(mockApplications);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/applications', {
        status: 'PENDING',
      });
    });
  });

  describe('getTransactions', () => {
    const mockTransactions: Transaction[] = [
      {
        id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        amount: 100,
        currency: 'EUR',
        time: '2020-01-01T00:00:00Z',
        navDate: '2019-12-31',
        priceCalculationDate: null,
        applicationTime: null,
        counterpartyIban: null,
        isin: 'EE3600109435',
        type: 'CONTRIBUTION_CASH',
        units: 10.0,
        nav: 10.0,
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockTransactions);
    });

    it('retrieves transactions correctly', async () => {
      const transactions = await getTransactions();

      expect(transactions).toEqual(mockTransactions);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/transactions', undefined);
    });
  });

  describe('getContributions', () => {
    const mockContributions: ThirdPillarContribution[] = [
      { time: '2020-01-01T00:00:00Z', sender: 'Employer', amount: 100, currency: 'EUR', pillar: 3 },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockContributions);
    });

    it('retrieves contributions correctly', async () => {
      const contributions = await getContributions();

      expect(contributions).toEqual(mockContributions);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/contributions', undefined);
    });
  });

  describe('getMandateDeadlines', () => {
    const mockMandateDeadlines: MandateDeadlines = {
      transferMandateFulfillmentDate: '2020-05-04',
      periodEnding: '2020-03-31T20:59:59.999999999Z',
      withdrawalFulfillmentDate: '2020-01-16',
      withdrawalLatestFulfillmentDate: '2020-01-20',
      earlyWithdrawalFulfillmentDate: '2020-09-01',
      transferMandateCancellationDeadline: '2020-03-31T20:59:59.999999999Z',
      withdrawalCancellationDeadline: '2019-12-31T21:59:59.999999999Z',
      earlyWithdrawalCancellationDeadline: '2020-07-31T20:59:59.999999999Z',
      paymentRateDeadline: '2020-11-30T21:59:59.999999999Z',
      paymentRateFulfillmentDate: '2021-01-01',
      secondPillarContributionEndDate: '2020-09-01',
      secondPillarRejoinDeadline: '2020-03-31T20:59:59.999999999Z',
      secondPillarRejoinContributionStartDate: '2020-09-01',
      thirdPillarPaymentDeadline: '2019-12-27T13:59:59.999999999Z',
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockMandateDeadlines);
    });

    it('retrieves mandate deadlines correctly', async () => {
      const mandateDeadlines = await getMandateDeadlines();

      expect(mandateDeadlines).toEqual(mockMandateDeadlines);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        '/v1/mandate-deadlines',
        undefined,
      );
    });

    it('returns the selected mock mode profile without calling the backend', async () => {
      writeMockModeConfiguration({ mandateDeadlines: 'NOVEMBER_2026_BEFORE_DEADLINE' });

      const mandateDeadlines = await getMandateDeadlines();

      expect(mandateDeadlines).toBe(mandateDeadlinesProfiles.NOVEMBER_2026_BEFORE_DEADLINE);
      expect(mockHttp.getWithAuthentication).not.toHaveBeenCalled();
      writeMockModeConfiguration(null);
    });
  });

  describe('postPaymentRateRedirect', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.postWithAuthentication.mockResolvedValue({ redirect: false });
    });

    it('asks the backend once for the redirect decision', async () => {
      const decision = await postPaymentRateRedirect();

      expect(decision).toEqual({ redirect: false });
      expect(mockHttp.postWithAuthentication).toHaveBeenCalledWith('/v1/me/payment-rate-redirect');
    });

    it('returns the selected mock mode profile without calling the backend', async () => {
      writeMockModeConfiguration({ paymentRateRedirect: 'TREATMENT' });

      const decision = await postPaymentRateRedirect();

      expect(decision).toBe(paymentRateRedirectProfiles.TREATMENT);
      expect(mockHttp.postWithAuthentication).not.toHaveBeenCalled();
      writeMockModeConfiguration(null);
    });
  });

  describe('getRejoinPermission', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue({ permitted: true });
    });

    it('asks the backend whether the person may rejoin the II pillar', async () => {
      const permission = await getRejoinPermission();

      expect(permission).toEqual({ permitted: true });
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        '/v1/rejoin-permission',
        undefined,
      );
    });

    it('returns the selected mock mode profile without calling the backend', async () => {
      writeMockModeConfiguration({ rejoinPermission: 'NOT_PERMITTED' });

      const permission = await getRejoinPermission();

      expect(permission).toBe(rejoinPermissionProfiles.NOT_PERMITTED);
      expect(mockHttp.getWithAuthentication).not.toHaveBeenCalled();
      writeMockModeConfiguration(null);
    });
  });

  describe('getNudge', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(nudgeProfiles.NONE);
    });

    it('retrieves the nudge decision for a context', async () => {
      const decision = await getNudge('THIRD_PILLAR_PAYMENT');

      expect(decision).toEqual(nudgeProfiles.NONE);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/me/nudge', {
        context: 'THIRD_PILLAR_PAYMENT',
      });
    });

    it('returns the selected mock mode profile without calling the backend', async () => {
      writeMockModeConfiguration({ nudge: 'THIRD_PILLAR_START' });

      const decision = await getNudge('THIRD_PILLAR_PAYMENT');

      expect(decision).toBe(nudgeProfiles.THIRD_PILLAR_START);
      expect(mockHttp.getWithAuthentication).not.toHaveBeenCalled();
      writeMockModeConfiguration(null);
    });
  });

  describe('createApplicationCancellation', () => {
    const applicationId = 1;
    const mockCancellationMandate: CancellationMandate = { mandateId: applicationId };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.postWithAuthentication.mockResolvedValue(mockCancellationMandate);
    });

    it('creates application cancellation correctly', async () => {
      const cancellationMandate = await createApplicationCancellation(applicationId);

      expect(cancellationMandate).toEqual(mockCancellationMandate);
      expect(mockHttp.postWithAuthentication).toHaveBeenCalledWith(
        `/v1/applications/${applicationId}/cancellations`,
        {},
      );
    });
  });

  describe('createTrackedEvent', () => {
    const eventType = 'PAGE_VIEW';
    const eventData = { page: 'home' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.postWithAuthentication.mockResolvedValue({ type: eventType, data: eventData });
    });

    it('creates a tracked event correctly', async () => {
      const trackedEvent = await createTrackedEvent(eventType, eventData);

      expect(trackedEvent).toEqual({ type: eventType, data: eventData });
      expect(mockHttp.postWithAuthentication).toHaveBeenCalledWith('/v1/t', {
        type: eventType,
        data: eventData,
      });
    });
  });

  describe('getPaymentLink', () => {
    const mockPayment: Payment = {
      type: 'SINGLE',
      paymentChannel: 'SWEDBANK',
      recipientPersonalCode: '12345678901',
      amount: 100,
      currency: 'EUR',
    };
    const mockPaymentLink: PaymentLink = { type: 'REDIRECT', url: 'https://example.com/payment' };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockPaymentLink);
    });

    it('retrieves payment link correctly', async () => {
      const paymentLink = await getPaymentLink(mockPayment);

      expect(paymentLink).toEqual(mockPaymentLink);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith('/v1/payments/link', mockPayment);
    });

    it('retrieves savings fund recurring payment link with recipient details', async () => {
      const recurringPayment: Payment = {
        type: 'SAVINGS_RECURRING',
        paymentChannel: 'LHV',
        recipientPersonalCode: '38812121215',
        amount: 50,
        currency: 'EUR',
      };
      const extendedLink: PaymentLink = {
        type: 'PREFILLED',
        url: 'https://www.lhv.ee/ibank/cf/portfolio/payment_standing_add?i_amount=50',
        recipientName: 'Tuleva Täiendav Kogumisfond',
        recipientIban: 'EE711010220306707220',
        description: '38812121215',
        amount: '50',
      };
      mockHttp.getWithAuthentication.mockResolvedValueOnce(extendedLink);

      const paymentLink = await getPaymentLink(recurringPayment);

      expect(paymentLink).toEqual(extendedLink);
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        '/v1/payments/link',
        recurringPayment,
      );
    });

    it('retrieves savings fund recurring payment link without paymentChannel returning null url', async () => {
      const otherPayment: Payment = {
        type: 'SAVINGS_RECURRING',
        recipientPersonalCode: '38812121215',
        amount: 50,
        currency: 'EUR',
      };
      const copyCardLink: PaymentLink = {
        type: 'PREFILLED',
        recipientName: 'Tuleva Täiendav Kogumisfond',
        recipientIban: 'EE711010220306707220',
        description: '38812121215',
        amount: '50',
      };
      mockHttp.getWithAuthentication.mockResolvedValueOnce(copyCardLink);

      const paymentLink = await getPaymentLink(otherPayment);

      expect(paymentLink.url).toBeUndefined();
      expect(paymentLink.type).toBe('PREFILLED');
      if (paymentLink.type === 'PREFILLED') {
        expect(paymentLink.recipientIban).toBe('EE711010220306707220');
      }
    });
  });

  describe('redirectToPayment', () => {
    const mockPayment: Payment = {
      type: 'SINGLE',
      paymentChannel: 'SWEDBANK',
      recipientPersonalCode: '12345678901',
      amount: 100,
      currency: 'EUR',
    };
    const mockPaymentLink: PaymentLink = { type: 'REDIRECT', url: 'https://example.com/payment' };

    beforeEach(() => {
      jest.clearAllMocks();

      window.open = jest.fn().mockImplementation(() => ({
        document: { write: jest.fn() },
        location: { replace: jest.fn() }, // Add location.replace to the new window mock if needed
      }));

      mockHttp.getWithAuthentication.mockResolvedValue(mockPaymentLink);
    });
    const originalLocation = window.location;
    let replaceSpy: jest.SpyInstance;
    let openSpy: jest.SpyInstance;

    beforeAll(() => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      delete window.location;
      window.location = { replace: jest.fn() } as any;
      replaceSpy = jest.spyOn(window.location, 'replace');
      openSpy = jest.spyOn(window, 'open').mockImplementation(
        () =>
          ({
            document: { write: jest.fn() },
          }) as any,
      );
    });

    afterAll(() => {
      window.location = originalLocation as any;
    });

    it('redirects to payment link for non-recurring payments', async () => {
      mockPayment.type = 'SINGLE';
      redirectToPayment(mockPayment);

      // Use setTimeout as an alternative to setImmediate
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(expect.any(String), mockPayment);
      expect(replaceSpy).toHaveBeenCalledWith(mockPaymentLink.url);
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('opens a new window for recurring payments and writes "Loading..."', async () => {
      mockPayment.type = 'RECURRING';
      redirectToPayment(mockPayment);

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(expect.any(String), mockPayment);

      expect(window.open).toHaveBeenCalled();
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const newWindow = window.open.mock.results[0].value;
      expect(newWindow.document.write).toHaveBeenCalledWith('Loading...');
    });

    it('redirects a recurring payment in the same window when the browser blocks access to the new one', async () => {
      const inaccessibleWindow = {
        get document(): Document {
          throw new DOMException('Blocked a frame', 'SecurityError');
        },
        location: { replace: jest.fn() },
        close: jest.fn(),
      };
      window.open = jest.fn().mockReturnValue(inaccessibleWindow);

      const redirect = await redirectToPayment({ ...mockPayment, type: 'RECURRING' });

      expect(redirect).toEqual({ openedInNewTab: false });
      expect(replaceSpy).toHaveBeenCalledWith(mockPaymentLink.url);
      expect(inaccessibleWindow.close).toHaveBeenCalled();
    });
  });

  describe('getSavingsFundBalance', () => {
    const mockSavingsAccountStatement = {
      fund: {
        fundManager: {
          name: 'Tuleva',
        },
        isin: 'EE0000003283',
        name: 'Tuleva Täiendav Kogumisfond',
        managementFeeRate: 0.002,
        pillar: null,
        ongoingChargesFigure: 0.0026,
        status: 'ACTIVE',
        inceptionDate: '2025-10-01',
      },
      value: 12,
      unavailableValue: null,
      currency: 'EUR',
      activeContributions: null,
      contributions: 10,
      subtractions: 0,
      profit: 2,
      units: 10,
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockHttp.getWithAuthentication.mockResolvedValue(mockSavingsAccountStatement);
    });

    it('retrieves and transforms savings fund balance correctly', async () => {
      const savingsFundBalance = await getSavingsFundBalance();

      expect(savingsFundBalance).toEqual({
        isin: 'EE0000003283',
        price: 12,
        unavailablePrice: 0,
        activeFund: null,
        currency: 'EUR',
        name: 'Tuleva Täiendav Kogumisfond',
        fundManager: { name: 'Tuleva' },
        managementFeePercent: 0.2,
        pillar: null,
        ongoingChargesFigure: 0.0026,
        contributions: 10,
        subtractions: 0,
        profit: 2,
        units: 10,
      });
      expect(mockHttp.getWithAuthentication).toHaveBeenCalledWith(
        expect.stringContaining('/v1/savings-account-statement'),
      );
    });

    it('returns fund with zero balance instead of null', async () => {
      mockHttp.getWithAuthentication.mockResolvedValue({
        ...mockSavingsAccountStatement,
        value: 0,
        unavailableValue: 0,
        contributions: 0,
        subtractions: 0,
        profit: 0,
        units: 0,
      });

      const savingsFundBalance = await getSavingsFundBalance();

      expect(savingsFundBalance).not.toBeNull();
      expect(savingsFundBalance).toEqual(
        expect.objectContaining({
          isin: 'EE0000003283',
          price: 0,
          unavailablePrice: 0,
        }),
      );
    });
  });
});
