import React, { useState } from 'react';
import { Link, useHistory, useLocation } from 'react-router-dom';
import { FormattedMessage, useIntl } from 'react-intl';
import { captureException } from '@sentry/browser';
import ThirdPillarPaymentsAmount from '../../../account/statusBox/thirdPillarStatusBox/ThirdPillarContributionAmount';
import './Payment.scss';
import { redirectToPayment } from '../../../common/api';
import { PaymentAmountInput } from './PaymentAmountInput';
import { OtherBankPaymentDetails } from './paymentDetails/OtherBankPaymentDetails';
import { useMe, useThirdPillarTaxHeadroom } from '../../../common/apiHooks';
import { PaymentHeadroom } from '../../thirdPillarTaxHeadroom/PaymentHeadroom';
import { PrefilledPayment, TAX_HEADROOM_PATH } from '../../thirdPillarTaxHeadroom/paths';
import {
  awaitsExpectedIncome,
  invitesHeadroomCalculation,
} from '../../thirdPillarTaxHeadroom/headroomFigures';
import {
  AvailablePaymentType,
  BankKey,
  paymentChannelFor,
  standingOrderDetailsAreTypedIn,
} from './types';
import { PaymentTypeSelection } from './PaymentTypeSelection';
import { PaymentBankButtons } from './PaymentBankButtons';
import { RecurringPaymentDetails } from './RecurringPaymentDetails';
import { PaymentSubmitSection } from './PaymentSubmitSection';
import { PartnerPaymentSubmitSection } from './PartnerPaymentSubmitSection';
import { handOverPaymentToPartner, isInPartnerSession } from '../../../TriggerProcedure/utils';

const DEFAULT_PAYMENT_AMOUNTS: Record<AvailablePaymentType, string> = {
  SINGLE: '1000',
  RECURRING: '200',
};

export const Payment: React.FunctionComponent = () => {
  useIntl();

  const location = useLocation<PrefilledPayment | undefined>();
  const searchParams = new URLSearchParams(location.search);
  const initialPaymentType: AvailablePaymentType =
    searchParams.get('type') === 'RECURRING' ? 'RECURRING' : 'SINGLE';
  const requestedAmount = location.state?.amount ? String(location.state.amount) : null;
  const [paymentType, setPaymentType] = useState<AvailablePaymentType>(initialPaymentType);
  const [paymentAmount, setPaymentAmount] = useState<string>(
    requestedAmount ?? DEFAULT_PAYMENT_AMOUNTS[initialPaymentType],
  );
  const [amountEdited, setAmountEdited] = useState<boolean>(requestedAmount !== null);
  const [inPartnerSession] = useState(isInPartnerSession);
  const [paymentBank, setPaymentBank] = useState<BankKey | 'other' | null>(
    inPartnerSession ? 'coop' : null,
  );
  const [error, setError] = useState<boolean>(false);
  const history = useHistory();

  const handlePaymentTypeChange = (type: AvailablePaymentType) => {
    setPaymentType(type);
    if (!amountEdited) {
      setPaymentAmount(DEFAULT_PAYMENT_AMOUNTS[type]);
    }
  };

  const { data: user } = useMe();
  const { data: taxHeadroom } = useThirdPillarTaxHeadroom();

  if (!user) {
    return null;
  }

  const showsTaxHeadroom =
    paymentType === 'SINGLE' && !!taxHeadroom && !awaitsExpectedIncome(taxHeadroom);

  const isSubmitDisabled = () =>
    !user.personalCode ||
    !paymentBank ||
    paymentBank === 'other' ||
    !paymentAmount ||
    Number(paymentAmount.replace(',', '.')) <= 0;

  const handleSubmit = async () => {
    setError(false);

    if (isSubmitDisabled()) {
      return;
    }

    const amount = Number(paymentAmount.replace(',', '.'));

    try {
      if (inPartnerSession) {
        await handOverPaymentToPartner(paymentType, user.personalCode, amount);
        return;
      }
      const { openedInNewTab } = await redirectToPayment({
        recipientPersonalCode: user.personalCode,
        amount,
        currency: 'EUR',
        type: paymentType,
        paymentChannel: paymentChannelFor(paymentBank),
      });
      if (
        openedInNewTab &&
        paymentType === 'RECURRING' &&
        !standingOrderDetailsAreTypedIn(paymentBank)
      ) {
        history.push('/3rd-pillar-payment/recurring-confirmation');
      }
    } catch (e) {
      setError(true);
      captureException(e);
    }
  };

  return (
    <div className="col-12 col-md-11 col-lg-8 mx-auto">
      <h1 className="mb-3">
        <FormattedMessage id="thirdPillarPayment.title" />
      </h1>
      {error && (
        <div className="alert alert-danger mt-5" role="alert">
          <FormattedMessage id="thirdPillarPayment.errorGeneratingLink" />
        </div>
      )}
      <PaymentTypeSelection paymentType={paymentType} setPaymentType={handlePaymentTypeChange} />
      <>
        <PaymentAmountInput
          paymentType={paymentType}
          value={paymentAmount}
          onChange={(event) => {
            const { value } = event.target;
            const euroRegex = /^\d+([.,]\d{0,2})?$/;

            if (value === '' || euroRegex.test(value)) {
              setPaymentAmount(value);
              setAmountEdited(true);
            }
          }}
          onWheel={(event) => event.currentTarget.blur()}
          max={showsTaxHeadroom ? undefined : 6000}
          className="mt-5 form-label fw-bold"
        />

        {showsTaxHeadroom && taxHeadroom ? (
          <PaymentHeadroom
            headroom={taxHeadroom}
            amount={Number(paymentAmount.replace(',', '.')) || 0}
            onUseRemaining={(remaining) => {
              setPaymentAmount(remaining.toString());
              setAmountEdited(true);
            }}
          />
        ) : (
          <div className="payment-amount-input-footer mt-3 text-body-secondary">
            <ThirdPillarPaymentsAmount />
            {paymentType === 'SINGLE' && invitesHeadroomCalculation(taxHeadroom) && (
              <div>
                <Link to={TAX_HEADROOM_PATH}>
                  <FormattedMessage id="thirdPillarPayment.taxHeadroom.ask" />
                </Link>
              </div>
            )}
            <div>
              <a href="//tuleva.ee/iii-sammas/" target="_blank" rel="noreferrer">
                {paymentType === 'SINGLE' && (
                  <FormattedMessage id="thirdPillarPayment.singlePaymentHowMuch" />
                )}
                {paymentType === 'RECURRING' && (
                  <FormattedMessage id="thirdPillarPayment.recurringPaymentHowMuch" />
                )}
              </a>
            </div>
          </div>
        )}

        {inPartnerSession ? (
          <PartnerPaymentSubmitSection
            paymentType={paymentType}
            handleSubmit={handleSubmit}
            disabled={isSubmitDisabled()}
          />
        ) : (
          <>
            <p className="mt-5 mb-2 fw-bold">
              {paymentType === 'SINGLE' && (
                <FormattedMessage id="thirdPillarPayment.singlePaymentBank" />
              )}
              {paymentType === 'RECURRING' && (
                <FormattedMessage id="thirdPillarPayment.recurringPaymentBank" />
              )}
            </p>

            <PaymentBankButtons paymentBank={paymentBank} setPaymentBank={setPaymentBank} />

            <div className="payment-details-container mt-5">
              {paymentType === 'RECURRING' && paymentBank && (
                <RecurringPaymentDetails
                  paymentBank={paymentBank}
                  paymentAmount={paymentAmount}
                  personalCode={user.personalCode}
                />
              )}
              {paymentType === 'SINGLE' && paymentBank === 'other' && (
                <OtherBankPaymentDetails
                  personalCode={user.personalCode}
                  amount={paymentAmount}
                  paymentType="SINGLE"
                />
              )}
              <PaymentSubmitSection
                paymentBank={paymentBank}
                paymentType={paymentType}
                handleSubmit={handleSubmit}
                disabled={isSubmitDisabled()}
              />
            </div>
          </>
        )}
      </>
    </div>
  );
};
