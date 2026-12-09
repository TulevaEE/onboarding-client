import { useMe } from '../../common/apiHooks';
import { usePaymentRateChange } from '../../account/statusBox/secondPillarStatusBox/PaymentRateSubRow';

export type RateOnDay = { loading: boolean; rate: number | null };

export const useRateOnDay = (day: string | null): RateOnDay => {
  const { data: user, isInitialLoading } = useMe();
  const current = user?.secondPillarPaymentRates?.current ?? null;
  const pending = user?.secondPillarPaymentRates?.pending ?? current;
  const change = usePaymentRateChange(
    {
      currentPaymentRate: current ?? 0,
      pendingPaymentRate: pending ?? 0,
    },
    { retryOnMount: false },
  );

  if (current === null) {
    return { loading: isInitialLoading, rate: null };
  }
  switch (change.state) {
    case 'NONE':
      return { loading: false, rate: current };
    case 'LOADING':
      return { loading: true, rate: null };
    case 'DATED':
      return {
        loading: false,
        rate: day !== null && change.fulfillmentDate <= day ? pending : current,
      };
    default:
      return { loading: false, rate: null };
  }
};
