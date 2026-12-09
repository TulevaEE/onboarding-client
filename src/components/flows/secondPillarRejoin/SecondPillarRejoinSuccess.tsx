import { FormattedMessage, useIntl } from 'react-intl';
import { Redirect, useLocation } from 'react-router-dom';
import { ACCOUNT_PATH } from '../../paths';
import { dayInTallinn, formatDateYear } from '../../common/dateFormatter';
import { ContributionRows } from '../secondPillarPaymentRate/ContributionRows';
import { SummaryItem } from '../common/SummaryItem';
import { usePageTitle } from '../../common/usePageTitle';
import { SuccessNotice } from '../common/SuccessNotice/SuccessNotice';
import { PaymentRate } from '../secondPillarPaymentRate/types';

const STATE_CONTRIBUTION_PERCENT = 4;

export type CurrentRateUntilNewOne = {
  currentRate: number;
  newRateFrom: string;
};

export type RejoinSummary = {
  contributionStartDate: string;
  cancellationDeadline: string;
  paymentRate: PaymentRate;
  currentRateUntilNewOne: CurrentRateUntilNewOne | null;
  fundName: string | null;
};

export const SecondPillarRejoinSuccess = () => {
  usePageTitle('pageTitle.secondPillarRejoin');
  const { state: summary } = useLocation<RejoinSummary | undefined>();

  if (!summary) {
    return <Redirect to={ACCOUNT_PATH} />;
  }

  return (
    <div className="col-12 col-md-11 col-lg-8 mx-auto">
      <RejoinSuccess {...summary} />
    </div>
  );
};

const RejoinSuccess = ({
  contributionStartDate,
  cancellationDeadline,
  paymentRate,
  currentRateUntilNewOne,
  fundName,
}: RejoinSummary) => {
  const { formatMessage } = useIntl();

  return (
    <SuccessNotice>
      <h2 className="text-center mt-3">
        <FormattedMessage id="secondPillarRejoin.success.heading" />
      </h2>
      <ul
        className="list-unstyled text-start mx-auto mt-4 mb-0"
        style={{ maxWidth: '26rem' }}
        aria-label={formatMessage({ id: 'secondPillarRejoin.success.summary' })}
      >
        <ContributionRows
          restartDate={contributionStartDate}
          rateOnRestart={currentRateUntilNewOne?.currentRate ?? paymentRate}
          rateOnRestartNote={<FormattedMessage id="secondPillarRejoin.success.taxFree" />}
          newRate={
            currentRateUntilNewOne && {
              from: currentRateUntilNewOne.newRateFrom,
              rate: paymentRate,
            }
          }
        />
        <SummaryItem
          label={<FormattedMessage id="secondPillarRejoin.success.stateAdds" />}
          note={<FormattedMessage id="secondPillarRejoin.success.stateAddsSource" />}
        >
          <FormattedMessage
            id="secondPillarRejoin.paymentRate.value"
            values={{ rate: STATE_CONTRIBUTION_PERCENT }}
          />
        </SummaryItem>
        {fundName && (
          <SummaryItem label={<FormattedMessage id="secondPillarRejoin.fund.label" />}>
            {fundName}
          </SummaryItem>
        )}
      </ul>
      <p className="mx-auto mt-4 mb-0 text-pretty" style={{ maxWidth: '26rem' }}>
        <FormattedMessage
          id="secondPillarRejoin.success.cancellation"
          values={{ deadline: formatDateYear(dayInTallinn(cancellationDeadline)) }}
        />
      </p>
    </SuccessNotice>
  );
};
