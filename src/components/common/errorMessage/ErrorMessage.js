import React from 'react';
import { PropTypes as Types } from 'prop-types';
import { FormattedMessage } from 'react-intl';

import {
  isIdEeInstructionsMessage,
  IdEeInstructionsMessage,
} from '../idEeInstructionsMessage/IdEeInstructionsMessage';
import { isNoStopApplicationError, NoStopApplicationMessage } from './NoStopApplicationMessage';
import { isEpisRefusedError, EpisRefusedMessage } from './EpisRefusedMessage';
import { isReceivesPensionError, ReceivesPensionMessage } from './ReceivesPensionMessage';
import './ErrorMessage.scss';

const noop = () => null;

const isPensionikeskusRefusal = ({ code }) =>
  isEpisRefusedError(code) || isNoStopApplicationError(code) || isReceivesPensionError(code);

const introMessageId = (errors) =>
  errors.length > 0 && errors.every(isPensionikeskusRefusal)
    ? 'error.messages.intro.pensionikeskus.rejected'
    : 'error.messages.intro';

const renderErrorDetail = (error) => {
  if (isNoStopApplicationError(error.code)) {
    return <NoStopApplicationMessage />;
  }
  if (isReceivesPensionError(error.code)) {
    return <ReceivesPensionMessage />;
  }
  if (isEpisRefusedError(error.code)) {
    return <EpisRefusedMessage reason={error.message} />;
  }
  return (
    <>
      {isIdEeInstructionsMessage(error.code) ? (
        <IdEeInstructionsMessage id={error.code} />
      ) : (
        <FormattedMessage id={error.code} />
      )}{' '}
      {error.message}
    </>
  );
};

const ErrorMessage = ({ errors, onCancel, overlayed }) => {
  const content = (
    <div className="bg-white shadow-sm rounded-3 p-5 text-center">
      <p>
        <b>
          <FormattedMessage id={introMessageId(errors.errors || [])} />
        </b>
      </p>
      {errors.errors &&
        errors.errors.map((error, index) => (
          <p
            className="error-message__detail mx-auto text-body-secondary small text-pretty"
            key={index}
          >
            {renderErrorDetail(error)}
          </p>
        ))}
      {onCancel !== noop ? (
        <button type="button" className="btn btn-primary mt-4" onClick={onCancel}>
          <FormattedMessage id="error.message.close" />
        </button>
      ) : (
        ''
      )}
    </div>
  );
  if (overlayed) {
    return (
      <div className="tv-modal">
        <div className="container mt-4 pt-4 px-3">{content}</div>
      </div>
    );
  }
  return <>{content}</>;
};

ErrorMessage.defaultProps = {
  errors: { errors: [] },
  onCancel: noop,
  overlayed: false,
};

ErrorMessage.propTypes = {
  errors: Types.shape({
    errors: Types.arrayOf(Types.shape({})),
  }),
  onCancel: Types.func,
  overlayed: Types.bool,
};

export function getGlobalErrorCode(errors) {
  const globalErrorCode = (((errors || {}).errors || []).find((error) => !error.path) || {}).code;
  const firstLocalErrorCode = (((errors || {}).errors || [])[0] || {}).code;

  return globalErrorCode || firstLocalErrorCode;
}

export default ErrorMessage;
