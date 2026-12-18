import React from 'react';
import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { waitFor, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Switch } from 'react-router-dom';
import { createMemoryHistory, History } from 'history';

import download from 'downloadjs';
import { CancellationFlow, flowPath } from './CancellationFlow';
import { initializeConfiguration } from '../../config/config';
import { createDefaultStore, login, renderWrapped } from '../../../test/utils';
import {
  cancellationBackend,
  smartIdMandateSigningBackend,
  mandatePreviewBackend,
  mandateDownloadBackend,
} from '../../../test/backend';
import { rejoin } from '../../account/ApplicationSection/fixtures';

jest.mock('downloadjs');

describe('When a user is cancelling an application', () => {
  const server = setupServer();
  let history: History;

  function initializeComponent() {
    history = createMemoryHistory();
    const store = createDefaultStore(history as any);
    login(store);

    renderWrapped(
      <Switch>
        <Route path={flowPath} component={CancellationFlow} />
      </Switch>,
      history as any,
      store,
    );
  }
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  beforeEach(() => {
    initializeConfiguration();
    server.use(
      rest.get('http://localhost/v1/applications', (req, res, ctx) =>
        res(ctx.status(200), ctx.json([testApplication(), rejoin])),
      ),
    );
    initializeComponent();
    act(() => {
      history.push('/applications/123/cancellation');
    });
  });

  test('the application being cancelled is shown', async () => {
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();
    expect(screen.getByText(testApplication().details.depositAccountIBAN)).toBeInTheDocument();

    // no cancellation button shown in the card
    expect(screen.queryByText('Cancel application')).not.toBeInTheDocument();
  });

  test('a cancellation mandate can be created and signed', async () => {
    const cancellation = cancellationBackend(server);
    smartIdMandateSigningBackend(server);
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    expect(cancellation.cancellationCreated).toBe(false);
    userEvent.click(screen.getByText('Sign and send mandate'));

    await waitFor(() => {
      expect(screen.getByText('9876')).toBeInTheDocument(); // signing code is shown
    });
    expect(screen.getByText(/the name Tuleva:$/)).toBeInTheDocument();
    expect(cancellation.cancellationCreated).toBe(true);
  });

  test('a preview can be downloaded of the cancellation mandate', async () => {
    cancellationBackend(server);
    mandatePreviewBackend(server);
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    expect(download).not.toHaveBeenCalled();
    userEvent.click(screen.getByText('Preview'));

    await waitFor(() => {
      expect(download).toHaveBeenCalledWith(
        expect.any(Blob),
        'Tuleva_avaldus_eelvaade.zip',
        'application/zip',
      );
    });
  });

  test('a success screen is shown', async () => {
    cancellationBackend(server);
    smartIdMandateSigningBackend(server);
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    userEvent.click(screen.getByText('Sign and send mandate'));

    await waitFor(
      () => {
        expect(screen.getByText('Application cancelled')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );

    expect(screen.getByText('Back to account page')).toBeInTheDocument();
  });

  test('the success screen lets you download the signed mandate', async () => {
    cancellationBackend(server);
    smartIdMandateSigningBackend(server);
    mandateDownloadBackend(server);
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    userEvent.click(screen.getByText('Sign and send mandate'));

    await waitFor(
      () => {
        expect(screen.getByText('Application cancelled')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );

    expect(download).not.toHaveBeenCalled();
    userEvent.click(screen.getByText(/Download/i));
    await waitFor(() => {
      expect(download).toHaveBeenCalledWith(
        expect.any(Blob),
        'Tuleva_avaldus.asice',
        'application/vnd.etsi.asic-e+zip',
      );
    });
  });

  test('names the application for exemption from contributions that signing files to cancel a rejoin application, as Pensionikeskus names it', async () => {
    act(() => {
      history.push(`/applications/${rejoin.id}/cancellation`);
    });

    expect(await screen.findByText('II pillar rejoin application')).toBeInTheDocument();
    expect(
      screen.getByText(
        'By signing you file a II pillar application for exemption from contributions, which cancels the following application:',
      ),
    ).toBeInTheDocument();
  });

  test('the saver sees an error when the cancellation is refused', async () => {
    cancellationRefused('invalid.mandate.rejoin.cancellation.deadline.passed');
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    userEvent.click(screen.getByText('Sign and send mandate'));

    expect(
      await screen.findByText('An error occurred. Please try again or reach out to us.'),
    ).toBeInTheDocument();
  });

  test('the saver sees an error when signing the cancellation fails', async () => {
    cancellationBackend(server);
    smartIdSigningFails();
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();

    userEvent.click(screen.getByText('Sign and send mandate'));

    expect(
      await screen.findByText('An error occurred. Please try again or reach out to us.'),
    ).toBeInTheDocument();
  });

  test('the saver can close the error and try again', async () => {
    cancellationRefused('invalid.mandate.rejoin.cancellation.deadline.passed');
    expect(await screen.findByText('II pillar early withdrawal application')).toBeInTheDocument();
    userEvent.click(screen.getByText('Sign and send mandate'));
    expect(
      await screen.findByText('An error occurred. Please try again or reach out to us.'),
    ).toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(
      screen.queryByText('An error occurred. Please try again or reach out to us.'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Sign and send mandate')).toBeInTheDocument();
  });

  function cancellationRefused(code: string) {
    server.use(
      rest.post('http://localhost/v1/applications/123/cancellations', (req, res, ctx) =>
        res(ctx.status(400), ctx.json({ errors: [{ code }] })),
      ),
    );
  }

  function smartIdSigningFails() {
    server.use(
      rest.put('http://localhost/v1/mandates/1/signature/smart-id', (req, res, ctx) =>
        res(
          ctx.status(500),
          ctx.json({ errors: [{ code: 'smart.id.signature.session.not.found' }] }),
        ),
      ),
    );
  }

  function testApplication() {
    return {
      id: 123,
      type: 'EARLY_WITHDRAWAL',
      status: 'PENDING',
      creationTime: new Date('December 17, 1995 03:24:00').toISOString(),
      details: {
        fulfillmentDate: new Date('January 2, 1995 03:24:00').toISOString(),
        depositAccountIBAN: 'EE123123123',
      },
    };
  }
});
