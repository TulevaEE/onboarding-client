import moment from 'moment';
import { FormattedMessage, useIntl } from 'react-intl';
import { dayInTallinn, formatMonth, todayInTallinn } from '../../common/dateFormatter';
import { useCompletedApplications } from '../../common/apiHooks';
import { Application } from '../../common/apiModels';
import Loader from '../../common/loader';
import { RejoinRefused } from './RejoinRefused';
import { RejoinRefusalReason } from './RejoinRefusalReason';
import styles from './RejoinNotYet.module.scss';
import { Timeline, TimelineStep } from '../../common/timeline/Timeline';
import { calendarFile, googleCalendarEvent, morningBeforeDeadline } from './calendarReminder';

const MONTHS_THE_WINDOW_STAYS_OPEN = 3;
const MONTHS_FROM_WINDOW_TO_CONTRIBUTIONS = 9;
const YEARS_WITHOUT_CONTRIBUTIONS = 5;
const DAY = 'YYYY-MM-DD';

export const opensFilingWindow = (day: string) => /-(12|04|08)-01$/.test(day);

const monthRange = (first: moment.Moment, last: moment.Moment) => (
  <>
    {last.isSame(first, 'year') ? first.format('MMMM') : formatMonth(first.format(DAY))}
    {'\u00A0– '}
    {formatMonth(last.format(DAY))}
  </>
);

const WaitLead = ({ filingOpens, today }: { filingOpens: string; today: string }) => (
  <FormattedMessage
    id="secondPillarRejoin.notYet.lead"
    values={{ yearsAhead: Number(filingOpens.slice(0, 4)) - Number(today.slice(0, 4)) }}
  />
);

const withdrawalFiledBetween = (
  applications: Application[] | undefined,
  firstMonth: moment.Moment,
  lastMonth: moment.Moment,
) =>
  applications?.find(
    (application) =>
      application.type === 'EARLY_WITHDRAWAL' &&
      moment(dayInTallinn(application.creationTime)).isBetween(
        firstMonth.clone().startOf('month'),
        lastMonth.clone().endOf('month'),
        'day',
        '[]',
      ),
  );

export const RejoinNotYet = ({ filingOpens }: { filingOpens: string }) => {
  const { formatMessage } = useIntl();
  const today = todayInTallinn();
  const { data: completedApplications, isLoading } = useCompletedApplications();
  const lastFilingMonth = moment(filingOpens).add(MONTHS_THE_WINDOW_STAYS_OPEN, 'months');
  const restart = moment(filingOpens).add(MONTHS_FROM_WINDOW_TO_CONTRIBUTIONS, 'months');
  const ended = restart.clone().subtract(YEARS_WITHOUT_CONTRIBUTIONS, 'years');
  const firstMonthToLeave = moment(filingOpens).subtract(YEARS_WITHOUT_CONTRIBUTIONS, 'years');
  const lastMonthToLeave = lastFilingMonth.clone().subtract(YEARS_WITHOUT_CONTRIBUTIONS, 'years');
  const withdrawal = withdrawalFiledBetween(
    completedApplications,
    firstMonthToLeave,
    lastMonthToLeave,
  );
  const reminder = {
    startsAt: morningBeforeDeadline(lastFilingMonth.clone().endOf('month').format(DAY)),
    title: formatMessage({ id: 'secondPillarRejoin.notYet.reminder.title' }),
    details: formatMessage(
      { id: 'secondPillarRejoin.notYet.reminder.details' },
      { url: `${window.location.origin}/2nd-pillar-rejoin` },
    ),
  };

  if (isLoading) {
    return <Loader className="align-middle my-4" />;
  }

  if (!withdrawal) {
    return (
      <RejoinRefused>
        <RejoinRefusalReason
          decision="REFUSED_BY_PENSIONIKESKUS"
          rejoinPossibleFrom={filingOpens}
        />
      </RejoinRefused>
    );
  }

  return (
    <RejoinRefused
      details={
        <Timeline label={formatMessage({ id: 'secondPillarRejoin.notYet.timeline' })}>
          <TimelineStep
            tense="past"
            caption={<FormattedMessage id="secondPillarRejoin.notYet.left" />}
            date={formatMonth(dayInTallinn(withdrawal.creationTime))}
          />
          <TimelineStep
            tense="past"
            caption={<FormattedMessage id="secondPillarRejoin.notYet.ended" />}
            date={formatMonth(ended.format(DAY))}
          />
          <TimelineStep
            tense="today"
            caption={<FormattedMessage id="secondPillarRejoin.notYet.today" />}
            date={formatMonth(today)}
          />
          <TimelineStep
            tense="next"
            caption={<FormattedMessage id="secondPillarRejoin.notYet.apply" />}
            date={monthRange(moment(filingOpens), lastFilingMonth)}
          >
            <span className={styles.reminder}>
              <FormattedMessage id="secondPillarRejoin.notYet.reminder" />{' '}
              <a href={googleCalendarEvent(reminder)} target="_blank" rel="noopener noreferrer">
                Google Calendar
              </a>
              <span aria-hidden="true"> · </span>
              <a href={calendarFile(reminder)} download="tuleva-ii-sammas.ics">
                iCal
              </a>
            </span>
          </TimelineStep>
          <TimelineStep
            tense="future"
            caption={<FormattedMessage id="secondPillarRejoin.notYet.restart" />}
            date={formatMonth(restart.format(DAY))}
          />
        </Timeline>
      }
    >
      <WaitLead filingOpens={filingOpens} today={today} />
    </RejoinRefused>
  );
};
