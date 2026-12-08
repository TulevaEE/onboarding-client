import React from 'react';
import { FormattedMessage } from 'react-intl';
import { useLocation } from 'react-router-dom';
import { Location } from 'history';
import config from 'react-global-configuration';
import { SuccessNotice } from '../common/SuccessNotice/SuccessNotice';
import { useMandateDeadlines } from '../../common/apiHooks';
import { formatDateFromWithYear, formatDateYear } from '../../common/dateFormatter';
import { Shimmer } from '../../common/shimmer/Shimmer';
import { TranslationKey } from '../../translations';
import { Nudge } from '../../common/nudge/Nudge';
import {
  RejoinDateAhead,
  useStoppedContributions,
} from '../secondPillarRejoin/StoppedContributions';

export const SecondPillarPaymentRateSuccess: React.FC = () => {
  const location: Location<{ fulfillmentDate: string; paymentRate: number; isDecreased: boolean }> =
    useLocation();
  const { paymentRate, isDecreased } = location.state || {};
  const { data: mandateDeadlines } = useMandateDeadlines();
  const contributions = useStoppedContributions();

  return (
    <>
      <SuccessNotice>
        <h2 className="text-center mt-3">
          <FormattedMessage id={successTitle(contributions.stopped, isDecreased)} />
        </h2>
        {contributions.loading ? (
          <div className="mt-5">
            <Shimmer height={24} />
          </div>
        ) : (
          <p className="mt-5 mb-0">
            {contributions.stopped ? (
              <>
                <FormattedMessage
                  id="secondPillarPaymentRateSuccess.descriptionNewRate.notContributing"
                  values={{
                    paymentRateFulfillmentDate: mandateDeadlines
                      ? formatDateFromWithYear(mandateDeadlines.paymentRateFulfillmentDate)
                      : '...',
                    paymentRate: paymentRate || '...',
                    b: (chunks: string) => <b>{chunks}</b>,
                  }}
                />
                <RejoinDateAhead date={contributions.rejoinDateAhead} />
              </>
            ) : (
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
            )}
          </p>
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

const successTitle = (contributionsStopped: boolean, isDecreased: boolean): TranslationKey => {
  if (contributionsStopped) {
    return 'success.done';
  }
  return isDecreased
    ? 'secondPillarPaymentRateSuccess.title.decrease'
    : 'secondPillarPaymentRateSuccess.title.increase';
};
