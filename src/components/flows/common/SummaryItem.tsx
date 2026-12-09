import { ReactNode } from 'react';

export const SummaryItem = ({
  label,
  note,
  children,
}: {
  label: ReactNode;
  note?: ReactNode;
  children: ReactNode;
}) => (
  <li className="d-flex justify-content-between gap-3 py-2 border-top">
    <span>
      {label}
      {note && (
        <>
          {' '}
          <small className="d-block text-reset">{note}</small>
        </>
      )}
    </span>{' '}
    <b className="text-end">{children}</b>
  </li>
);
