import { FormattedMessage } from 'react-intl';
import { contactLinks } from './contactLinks';

const EPIS_REFUSED_ERROR = 'mandate.processing.error.epis.refused';

export const isEpisRefusedError = (code: string) => code === EPIS_REFUSED_ERROR;

export const EpisRefusedMessage = ({ reason }: { reason: string }) => (
  <FormattedMessage id={EPIS_REFUSED_ERROR} values={{ reason, ...contactLinks }} />
);
