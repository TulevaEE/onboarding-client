import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useLocation } from 'react-router-dom';
import { Location } from 'history';
import config from 'react-global-configuration';
import { SuccessNotice } from '../common/SuccessNotice/SuccessNotice';
import { useMandateDeadlines } from '../../common/apiHooks';
import { useRateOnDay } from './rateOnDay';
import { ContributionRows } from './ContributionRows';
import { formatDateFromWithYear, formatDateYear } from '../../common/dateFormatter';
import { Shimmer } from '../../common/shimmer/Shimmer';
import { TranslationKey } from '../../translations';
import { Nudge } from '../../common/nudge/Nudge';
import {
  RejoinDateAhead,
  restartsBefore,
  StoppedContributions,
  useStoppedContributions,
} from '../secondPillarRejoin/StoppedContributions';

export const SecondPillarPaymentRateSuccess: React.FC = () => {
  const location: Location<{
    fulfillmentDate: string;
    paymentRate: number;
    isDecreased: boolean;
  }> = useLocation();
  const { paymentRate, isDecreased } = location.state || {};
  const { data: mandateDeadlines } = useMandateDeadlines();
  const contributions = useStoppedContributions();
  const rateOnRestart = useRateOnDay(contributions.restartDate);
  const waitingForContributionDetails =
    contributions.loading ||
    (contributions.stopped &&
      contributions.restartDate !== null &&
      (!mandateDeadlines || rateOnRestart.loading));

  return (
    <>
      <SuccessNotice>
        <h2 className="text-center mt-3">
          <FormattedMessage id={successTitle(contributions.stopped, isDecreased)} />
        </h2>
        {waitingForContributionDetails ? (
          <div className="mt-5">
            <Shimmer height={24} />
          </div>
        ) : (
          <div className="mt-5">
            {contributions.stopped ? (
              <StoppedDescription
                contributions={contributions}
                paymentRate={paymentRate}
                rateOnRestart={rateOnRestart.rate}
                paymentRateFulfillmentDate={mandateDeadlines?.paymentRateFulfillmentDate}
              />
            ) : (
              <p className="mb-0">
                <FormattedMessage
                  id={
                    isDecreased
                      ? 'secondPillarPaymentRateSuccess.descriptionNewRate.decrease'
                      : 'secondPillarPaymentRateSuccess.descriptionNewRate.increase'
                  }
                  values={{
                    paymentRateFulfillmentDate:
                      formatDateYear(mandateDeadlines?.paymentRateFulfillmentDate) || '...',
                    paymentRate: paymentRate || '...',
                    paymentRateDeadline:
                      formatDateYear(mandateDeadlines?.paymentRateDeadline) || '...',
                    b: (chunks: string) => <b>{chunks}</b>,
                  }}
                />
              </p>
            )}
          </div>
        )}

        <a
          className="btn btn-outline-primary mt-5"
          href={`/account${config.get('language') === 'en' ? '?language=en' : ''}`}
        >
          <FormattedMessage id="secondPillarPaymentRateSuccess.accountLink" />
        </a>
      </SuccessNotice>
      <Nudge context="SECOND_PILLAR_PAYMENT_RATE" />
    </>
  );
};

const bold = (chunks: string) => <b>{chunks}</b>;

const StoppedDescription = ({
  contributions,
  paymentRate,
  rateOnRestart,
  paymentRateFulfillmentDate,
}: {
  contributions: StoppedContributions;
  paymentRate: number | undefined;
  rateOnRestart: number | null;
  paymentRateFulfillmentDate: string | undefined;
}) => {
  const { formatMessage } = useIntl();
  const { restartDate } = contributions;
  if (!restartDate || !paymentRateFulfillmentDate) {
    return (
      <p className="mb-0">
        <FormattedMessage
          id="secondPillarPaymentRateSuccess.descriptionNewRate.notContributing"
          values={{ paymentRate: paymentRate || '...', b: bold }}
        />
        <RejoinDateAhead date={contributions.rejoinDateAhead} />
      </p>
    );
  }
  if (!restartsBefore(restartDate, paymentRateFulfillmentDate) || rateOnRestart === paymentRate) {
    return (
      <p className="mb-0">
        <FormattedMessage
          id="secondPillarPaymentRateSuccess.descriptionNewRate.restartAfterNewRate"
          values={{
            restartDate: formatDateFromWithYear(restartDate),
            paymentRate: paymentRate || '...',
            b: bold,
          }}
        />
      </p>
    );
  }
  return (
    <>
      <ul
        className="list-unstyled text-start mx-auto mb-0"
        style={{ maxWidth: '26rem' }}
        aria-label={formatMessage({ id: 'secondPillarRejoin.success.summary' })}
      >
        <ContributionRows
          restartDate={restartDate}
          rateOnRestart={rateOnRestart}
          newRate={{ from: paymentRateFulfillmentDate, rate: paymentRate }}
        />
      </ul>
      <p className="mt-4 mb-0">
        <FormattedMessage id="secondPillarPaymentRateSuccess.takesEffectAutomatically" />
      </p>
    </>
  );
};

const successTitle = (contributionsStopped: boolean, isDecreased: boolean): TranslationKey => {
  if (contributionsStopped) {
    return 'success.done';
  }
  return isDecreased
    ? 'secondPillarPaymentRateSuccess.title.decrease'
    : 'secondPillarPaymentRateSuccess.title.increase';
};
