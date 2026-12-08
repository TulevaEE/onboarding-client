import { FormattedMessage } from 'react-intl';
import { useMe, useRejoinPermission } from '../../common/apiHooks';
import { formatDateFromWithYear } from '../../common/dateFormatter';
import { hasStoppedContributing } from '../../common/secondPillarContributions';
import { dateToWaitForRejoining } from './RejoinRefusalReason';

export const useStoppedContributions = (): {
  loading: boolean;
  stopped: boolean;
  rejoinDateAhead: string | null;
} => {
  const { data: user, isInitialLoading: loadingUser } = useMe();
  const contributions = user?.secondPillarContributions;
  const stopped = hasStoppedContributing(contributions);
  const { data: rejoinPermission, isInitialLoading: askingWhetherPermitted } = useRejoinPermission({
    enabled: stopped,
  });

  return {
    loading: loadingUser || askingWhetherPermitted,
    stopped,
    rejoinDateAhead: dateToWaitForRejoining(
      contributions?.rejoinPossibleFrom,
      rejoinPermission?.decision,
    ),
  };
};

export const RejoinDateAhead = ({ date }: { date: string | null }) =>
  date ? (
    <>
      {' '}
      <FormattedMessage
        id="secondPillarRejoin.rejoinPossibleFrom"
        values={{ date: formatDateFromWithYear(date) }}
      />
    </>
  ) : null;
