import { ReactNode } from 'react';

export const contactLinks = {
  mail: (chunks: ReactNode) => <a href="mailto:tuleva@tuleva.ee">{chunks}</a>,
  tel: (chunks: ReactNode) => <a href="tel:+3726445100">{chunks}</a>,
};
