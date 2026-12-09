import { FormattedMessage } from 'react-intl';
import { contactLinks } from './contactLinks';

const NO_STOP_APPLICATION_ERROR =
  'mandate.processing.error.epis.contributions.not.stopped.by.application';

export const isNoStopApplicationError = (code: string) => code === NO_STOP_APPLICATION_ERROR;

export const NoStopApplicationMessage = () => (
  <FormattedMessage id={NO_STOP_APPLICATION_ERROR} values={contactLinks} />
);
