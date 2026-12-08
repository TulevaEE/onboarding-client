import { pendingApplicationsProfiles } from './pendingApplications';

const profilesLoadedAt = (now: string): typeof pendingApplicationsProfiles => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(now));
  let profiles!: typeof pendingApplicationsProfiles;
  jest.isolateModules(() => {
    profiles =
      jest.requireActual<typeof import('./pendingApplications')>(
        './pendingApplications',
      ).pendingApplicationsProfiles;
  });
  return profiles;
};

describe('pending applications mock profiles', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('lists an application for making contributions only for a leaver who filed one, as no II pillar saver can have one', () => {
    const profilesWithRejoin = Object.entries(pendingApplicationsProfiles)
      .filter(([, applications]) => applications.some(({ type }) => type === 'REJOIN'))
      .map(([profileName]) => profileName);

    expect(profilesWithRejoin).toEqual(['SECOND_PILLAR_REJOIN']);
  });

  it.each([
    ['2026-11-15T10:00:00Z', '2026-11-30T21:59:59.999Z', '2027-05-01'],
    ['2026-12-01T10:00:00Z', '2027-03-31T20:59:59.999Z', '2027-09-01'],
    ['2026-12-08T10:00:00Z', '2027-03-31T20:59:59.999Z', '2027-09-01'],
    ['2027-01-15T10:00:00Z', '2027-03-31T20:59:59.999Z', '2027-09-01'],
    ['2027-03-31T21:30:00Z', '2027-03-31T20:59:59.999Z', '2027-09-01'],
    ['2027-03-31T22:30:00Z', '2027-07-31T20:59:59.999Z', '2028-01-01'],
    ['2027-05-20T10:00:00Z', '2027-07-31T20:59:59.999Z', '2028-01-01'],
    ['2027-08-01T10:00:00Z', '2027-11-30T21:59:59.999Z', '2028-05-01'],
  ])(
    'dates a rejoin filed an hour before the mock is opened at %s as the backend does, in Tallinn time: cancellable until %s, contributions from %s',
    (openedAt, cancellationDeadline, fulfillmentDate) => {
      const [rejoin] = profilesLoadedAt(openedAt).SECOND_PILLAR_REJOIN;
      const anHourBeforeOpening = new Date(Date.parse(openedAt) - 60 * 60 * 1000).toISOString();

      expect(rejoin).toEqual({
        id: 9003,
        status: 'PENDING',
        creationTime: anHourBeforeOpening,
        type: 'REJOIN',
        details: { cancellationDeadline, fulfillmentDate },
      });
    },
  );
});
