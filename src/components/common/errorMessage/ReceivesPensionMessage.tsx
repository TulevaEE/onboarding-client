import { FormattedMessage } from 'react-intl';
import { contactLinks } from './contactLinks';

const RECEIVES_PENSION_ERROR = 'mandate.processing.error.epis.receives.pension';

export const isReceivesPensionError = (code: string) => code === RECEIVES_PENSION_ERROR;

export const ReceivesPensionMessage = () => (
  <FormattedMessage id={RECEIVES_PENSION_ERROR} values={contactLinks} />
);
