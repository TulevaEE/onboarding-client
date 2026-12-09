import { FormattedMessage } from 'react-intl';
import { dayInTallinn, formatDateUntil } from '../../common/dateFormatter';

export const RejoinDisclaimers = ({
  cancellationDeadline,
  className = '',
}: {
  cancellationDeadline: string;
  className?: string;
}) => (
  <p role="note" className={`mb-0 ${className}`}>
    <FormattedMessage id="secondPillarRejoin.restriction.summary" />{' '}
    <FormattedMessage
      id="secondPillarRejoin.restriction.cancellation"
      values={{ deadline: formatDateUntil(dayInTallinn(cancellationDeadline)) }}
    />
  </p>
);
