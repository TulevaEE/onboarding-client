import React from 'react';
import { FormattedMessage } from 'react-intl';
import { useServiceStatus } from '../common/apiHooks';

export const Maintenance: React.FC = () => {
  const { data: serviceStatus } = useServiceStatus();

  if (serviceStatus?.epis !== 'DEGRADED') {
    return null;
  }

  return (
    <div className="text-center mb-4">
      <link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet" />
      <div className="material-icons">build</div>
      <div>
        <FormattedMessage id="login.high_load" />
      </div>
    </div>
  );
};
