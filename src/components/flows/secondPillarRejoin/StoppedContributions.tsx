import { FormattedMessage } from 'react-intl';
import { useMe, usePendingApplications, useRejoinPermission } from '../../common/apiHooks';
import { formatDateFromWithYear } from '../../common/dateFormatter';
import { hasStoppedContributing } from '../../common/secondPillarContributions';
import { isRejoinApplication } from '../../account/ApplicationSection/ApplicationFunctions';
import { dateToWaitForRejoining } from './RejoinRefusalReason';

export type StoppedContributions = {
  loading: boolean;
  stopped: boolean;
  cannotRestart: boolean;
  restartDate: string | null;
  rejoinDateAhead: string | null;
};

export const useStoppedContributions = (): StoppedContributions => {
  const { data: user, isInitialLoading: loadingUser } = useMe();
  const contributions = user?.secondPillarContributions;
  const stopped = hasStoppedContributing(contributions);
  const { data: rejoinPermission, isInitialLoading: askingWhetherPermitted } = useRejoinPermission({
    enabled: stopped,
    retryOnMount: false,
  });
  const { data: pendingApplications, isInitialLoading: loadingApplications } =
    usePendingApplications({ retryOnMount: false });

  return {
    loading: loadingUser || (stopped && (askingWhetherPermitted || loadingApplications)),
    stopped,
    cannotRestart: rejoinPermission?.decision === 'CONTRIBUTIONS_CANNOT_RESTART',
    restartDate: pendingApplications?.find(isRejoinApplication)?.details.fulfillmentDate ?? null,
    rejoinDateAhead: dateToWaitForRejoining(
      contributions?.rejoinPossibleFrom,
      rejoinPermission?.decision,
    ),
  };
};

export const restartsBefore = (restartDate: string, day: string) => restartDate < day;

export const RejoinDateAhead = ({ date }: { date: string | null }) =>
  date ? (
    <>
      {' '}
      <span className="d-block">
        <FormattedMessage
          id="secondPillarRejoin.rejoinPossibleFrom"
          values={{ date: formatDateFromWithYear(date) }}
        />
      </span>
    </>
  ) : null;
