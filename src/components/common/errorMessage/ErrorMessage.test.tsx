import React from 'react';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import translations from '../../translations/translations.en.json';
import estonianTranslations from '../../translations/translations.et.json';
import ErrorMessage from './ErrorMessage';

const MESSAGES = { en: translations, et: estonianTranslations };

const REFUSAL_REASON = {
  en: 'The person has no pension account.',
  et: 'Isikul puudub pensionikonto.',
};

const pensionikeskusRefusal = (language: 'en' | 'et') => ({
  code: 'mandate.processing.error.epis.refused',
  message: REFUSAL_REASON[language],
  arguments: [],
});

const unknownEpisError = {
  code: 'mandate.processing.error.epis.unknown',
  message: 'Unknown error from EPIS',
};

const RETRY_INTRO = {
  en: /^An error occurred\. Please try again or reach out to us\.$/,
  et: /^Esines viga\. Palun proovi uuesti või võta meiega ühendust\.$/,
};

const REJECTED_INTRO = {
  en: /^Pensionikeskus rejected the application\.$/,
  et: /^Pensionikeskus lükkas avalduse tagasi\.$/,
};

describe('ErrorMessage', () => {
  it.each([
    [
      'en',
      /^Reason: The person has no pension account\. If you have questions, write to tuleva@tuleva\.ee or call 644\s5100\.$/,
    ],
    [
      'et',
      /^Põhjus: Isikul puudub pensionikonto\. Kui sul on küsimusi, kirjuta tuleva@tuleva\.ee või helista 644\s5100\.$/,
    ],
  ] as const)(
    'tells in %s that Pensionikeskus rejected the application, gives its reason once and ways to reach us instead of asking to retry',
    (language, explanation) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage errors={{ errors: [pensionikeskusRefusal(language)] }} />
        </IntlProvider>,
      );

      expect(screen.getByText(REJECTED_INTRO[language])).toBeInTheDocument();
      expect(screen.queryByText(RETRY_INTRO[language])).not.toBeInTheDocument();
      expect(screen.getByText(REFUSAL_REASON[language], { exact: false })).toHaveTextContent(
        explanation,
      );
      expect(screen.getByRole('link', { name: 'tuleva@tuleva.ee' })).toHaveAttribute(
        'href',
        'mailto:tuleva@tuleva.ee',
      );
      expect(screen.getByRole('link', { name: /^644\s5100$/ })).toHaveAttribute(
        'href',
        'tel:+3726445100',
      );
    },
  );

  it.each(['en', 'et'] as const)(
    'tells in %s that Pensionikeskus rejected the application when it refused a rejoin for want of a stop application',
    (language) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage
            errors={{
              errors: [
                {
                  code: 'mandate.processing.error.epis.contributions.not.stopped.by.application',
                  message: 'Contributions were not stopped by an application',
                },
              ],
            }}
          />
        </IntlProvider>,
      );

      expect(screen.getByText(REJECTED_INTRO[language])).toBeInTheDocument();
      expect(screen.queryByText(RETRY_INTRO[language])).not.toBeInTheDocument();
    },
  );

  it.each([
    ['en', /^Reason: The person has no pension account\./],
    ['et', /^Põhjus: Isikul puudub pensionikonto\./],
  ] as const)(
    'keeps asking in %s to try again when a Pensionikeskus refusal comes with another error',
    (language, refusal) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage errors={{ errors: [pensionikeskusRefusal(language), unknownEpisError] }} />
        </IntlProvider>,
      );

      expect(screen.getByText(RETRY_INTRO[language])).toBeInTheDocument();
      expect(screen.queryByText(REJECTED_INTRO[language])).not.toBeInTheDocument();
      expect(screen.getByText(refusal)).toBeInTheDocument();
    },
  );

  it.each([
    ['en', /^Unknown Estonian Pension Information system error Unknown error from EPIS$/],
    ['et', /^Tundmatu Eesti Pensioni Infosüsteemi viga Unknown error from EPIS$/],
  ] as const)(
    'asks in %s to try again and shows the raw detail when Pensionikeskus failed without a reason',
    (language, detail) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage errors={{ errors: [unknownEpisError] }} />
        </IntlProvider>,
      );

      expect(screen.getByText(RETRY_INTRO[language])).toBeInTheDocument();
      expect(screen.getByText(detail)).toBeInTheDocument();
    },
  );

  it.each([
    [
      'en',
      /^According to Pensionikeskus, you already receive a pension, so you cannot rejoin the II\spillar right now\. If you have questions, write to tuleva@tuleva\.ee or call 644\s5100\.$/,
    ],
    [
      'et',
      /^Pensionikeskuse andmetel makstakse sulle juba pensioni, seega ei saa sa praegu II\ssambaga uuesti liituda\. Kui sul on küsimusi, kirjuta tuleva@tuleva\.ee või helista 644\s5100\.$/,
    ],
  ] as const)(
    'tells in %s, without calling them a pensioner, that Pensionikeskus refused a rejoin because they already receive a pension',
    (language, explanation) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage
            errors={{
              errors: [
                {
                  code: 'mandate.processing.error.epis.receives.pension',
                  message: 'Pensionikeskus records the person as receiving a pension',
                },
              ],
            }}
          />
        </IntlProvider>,
      );

      expect(screen.getByText(REJECTED_INTRO[language])).toBeInTheDocument();
      expect(screen.queryByText(RETRY_INTRO[language])).not.toBeInTheDocument();
      expect(
        screen.getByText(/already receive a pension|makstakse sulle juba pensioni/),
      ).toHaveTextContent(explanation);
      expect(screen.queryByText(/records the person/)).not.toBeInTheDocument();
      expect(screen.queryByText(/pensionär|retired/i)).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'tuleva@tuleva.ee' })).toHaveAttribute(
        'href',
        'mailto:tuleva@tuleva.ee',
      );
    },
  );

  it('explains a rejoin Pensionikeskus refused for want of a stop application, with ways to reach us and no raw detail', () => {
    render(
      <IntlProvider locale="en" messages={translations}>
        <ErrorMessage
          errors={{
            errors: [
              {
                code: 'mandate.processing.error.epis.contributions.not.stopped.by.application',
                message: 'Contributions were not stopped by an application',
              },
            ],
          }}
        />
      </IntlProvider>,
    );

    expect(
      screen.getByText(
        /You can only rejoin if you ended your contributions by applying to withdraw your money or to stop payments\. After a fund pension, a pension contract or a lump sum, contributions cannot be restarted\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Contributions were not stopped/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'tuleva@tuleva.ee' })).toHaveAttribute(
      'href',
      'mailto:tuleva@tuleva.ee',
    );
    expect(screen.getByRole('link', { name: /^644\s5100$/ })).toHaveAttribute(
      'href',
      'tel:+3726445100',
    );
  });

  it('links a missing ID software to its installation instructions', () => {
    render(
      <IntlProvider locale="en" messages={translations}>
        <ErrorMessage errors={{ errors: [{ code: 'web.eid.id.software.missing' }] }} />
      </IntlProvider>,
    );

    expect(screen.getByText(/ID.software is not installed/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Install\sit from id\.ee$/ })).toHaveAttribute(
      'href',
      'https://www.id.ee/en/article/install-id-software/',
    );
  });

  it.each([
    [
      'en',
      /^The signing certificate on your ID.card is not valid/,
      /^The signing certificate on your ID.card is not valid: it has been revoked or suspended\. Read what to do on id\.ee\. Meanwhile, log in with Smart.ID or Mobile.ID to sign\.$/,
      /^Read what to do on id\.ee$/,
      'https://www.id.ee/en/article/validity-of-id-card-certificates/',
    ],
    [
      'et',
      /^Sinu ID.kaardi allkirjastamise sertifikaat ei kehti/,
      /^Sinu ID.kaardi allkirjastamise sertifikaat ei kehti: see on tühistatud või peatatud\. Mida edasi teha, loe id\.ee lehelt\. Seni logi allkirjastamiseks sisse Smart.ID või mobiil.ID.ga\.$/,
      /^loe id\.ee lehelt$/,
      'https://www.id.ee/artikkel/id-kaardi-sertifikaatide-kehtivus/',
    ],
  ] as const)(
    'explains in %s that the ID-card signing certificate is not valid and links to what id.ee says to do about it',
    (language, opening, explanation, linkText, href) => {
      render(
        <IntlProvider locale={language} messages={MESSAGES[language]}>
          <ErrorMessage errors={{ errors: [{ code: 'id.card.signing.certificate.revoked' }] }} />
        </IntlProvider>,
      );

      expect(screen.getByText(opening)).toHaveTextContent(explanation);
      expect(screen.getByRole('link', { name: linkText })).toHaveAttribute('href', href);
    },
  );

  it.each([
    [
      'signature.not.awaited',
      'en',
      /^This contract is not waiting for your signature right now\. It may have been cancelled\.$/,
    ],
    [
      'signature.not.awaited',
      'et',
      /^See leping ei oota praegu sinu allkirja\. Võimalik, et see on tühistatud\.$/,
    ],
    [
      'signature.session.entity.mismatch',
      'en',
      /^Signing was started for another document\. Please start signing again\.$/,
    ],
    [
      'signature.session.entity.mismatch',
      'et',
      /^Allkirjastamist alustati teise dokumendi jaoks\. Palun alusta allkirjastamist uuesti\.$/,
    ],
    ['signature.service.unavailable', 'en', /^Signing is temporarily unavailable\.$/],
    ['signature.service.unavailable', 'et', /^Allkirjastamine on ajutiselt häiritud\.$/],
  ] as const)('explains the signing refusal %s in %s', (code, language, explanation) => {
    render(
      <IntlProvider locale={language} messages={MESSAGES[language]}>
        <ErrorMessage errors={{ errors: [{ code }] }} />
      </IntlProvider>,
    );

    expect(screen.getByText(explanation)).toBeInTheDocument();
  });
});
