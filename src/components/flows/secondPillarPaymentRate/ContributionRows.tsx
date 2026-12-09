import { FormattedMessage } from 'react-intl';
import { formatDateFromWithYear, formatDateYear } from '../../common/dateFormatter';
import { SummaryItem } from '../common/SummaryItem';

export type NewRate = { from: string; rate: number | undefined };

export const ContributionRows = ({
  restartDate,
  rateOnRestart,
  newRate,
}: {
  restartDate: string;
  rateOnRestart: number | null;
  newRate: NewRate | null;
}) => (
  <>
    <SummaryItem label={<FormattedMessage id="secondPillarRejoin.success.contributionsStart" />}>
      {formatDateYear(restartDate)}
    </SummaryItem>
    {rateOnRestart !== null && (
      <SummaryItem
        label={<FormattedMessage id="secondPillarRejoin.paymentRate.label" />}
        note={<FormattedMessage id="secondPillarRejoin.success.taxFree" />}
      >
        <FormattedMessage
          id="secondPillarRejoin.paymentRate.value"
          values={{ rate: rateOnRestart }}
        />
      </SummaryItem>
    )}
    {newRate && (
      <SummaryItem
        label={
          <FormattedMessage
            id="secondPillarRejoin.success.from"
            values={{ date: formatDateFromWithYear(newRate.from) }}
          />
        }
      >
        <FormattedMessage
          id="secondPillarRejoin.paymentRate.value"
          values={{ rate: newRate.rate || '...' }}
        />
      </SummaryItem>
    )}
  </>
);
