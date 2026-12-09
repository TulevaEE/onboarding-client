import { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Timeline, TimelineStep } from '../../common/timeline/Timeline';
import { formatDateYear } from '../../common/dateFormatter';

export const RestartStep = ({ date, rate }: { date: string; rate: number | null }) => (
  <TimelineStep
    tense="future"
    caption={
      rate === null ? (
        <FormattedMessage id="contributionTimeline.restartWithoutRate" />
      ) : (
        <FormattedMessage id="contributionTimeline.restart" values={{ rate }} />
      )
    }
    date={formatDateYear(date)}
  />
);

export const NewRateStep = ({ date, rate }: { date: string; rate: number | null }) => (
  <TimelineStep
    tense="future"
    caption={
      rate === null ? (
        <FormattedMessage id="contributionTimeline.yourChoice" />
      ) : (
        <FormattedMessage id="contributionTimeline.newRate" values={{ rate }} />
      )
    }
    date={formatDateYear(date)}
  />
);

export const ContributionTimeline = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => {
  const { formatMessage } = useIntl();
  return (
    <Timeline label={formatMessage({ id: 'contributionTimeline.label' })} className={className}>
      {children}
    </Timeline>
  );
};
