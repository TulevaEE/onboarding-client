import { useDispatch, useSelector } from 'react-redux';
import { useApplicationCancellation } from '../../common/apiHooks';
import { ErrorResponse } from '../../common/apiModels';
import { setCancellationMandateId } from '../../exchange/actions';
import { useMandatePreview, useMandateSigning } from '../../exchange/hooks';

export function useCancellationWithSigning(): {
  cancelApplication: (applicationId: number) => void;
  cancelSigning: () => void;
  cancellationMandateId: number | null;
  signedMandateId: number | null;
  loading: boolean;
  challengeCode: string | null;
  error: ErrorResponse | null;
  resetError: () => void;
} {
  const mutation = useApplicationCancellation();
  const signing = useMandateSigning();
  const dispatch = useDispatch();
  const cancellationMandateId = useSelector<
    { exchange: { cancellationMandateId: number | null } },
    number | null
  >((state) => state.exchange.cancellationMandateId);

  function cancelApplication(applicationId: number) {
    mutation.mutate(applicationId, {
      onSuccess: (cancellation) => {
        dispatch(setCancellationMandateId(cancellation.mandateId));
        signing.sign({ id: cancellation.mandateId, pillar: 2 });
      },
    });
  }

  function resetError() {
    mutation.reset();
    signing.resetError();
  }

  function cancelSigning() {
    dispatch(setCancellationMandateId(null));
    signing.cancel();
  }

  return {
    cancelApplication,
    cancelSigning,
    cancellationMandateId,
    signedMandateId: signing.signedMandateId,
    loading: mutation.isLoading || signing.loading,
    challengeCode: signing.challengeCode,
    error: (mutation.error as ErrorResponse | null) ?? signing.error,
    resetError,
  };
}

export function useCancellationPreview(): {
  downloadPreview: (applicationId: number) => void;
} {
  const mutation = useApplicationCancellation();
  const preview = useMandatePreview();

  async function downloadPreview(applicationId: number) {
    const cancellation = await mutation.mutateAsync(applicationId);
    preview.downloadPreview({ id: cancellation.mandateId, pillar: 2 });
  }

  return {
    downloadPreview,
  };
}
