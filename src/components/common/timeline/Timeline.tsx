import { ReactNode } from 'react';
import styles from './Timeline.module.scss';

export type TimelineTense = 'past' | 'today' | 'next' | 'future';

export const Timeline = ({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  <ol className={[styles.timeline, className].filter(Boolean).join(' ')} aria-label={label}>
    {children}
  </ol>
);

export const TimelineStep = ({
  tense,
  caption,
  date,
  children,
}: {
  tense: TimelineTense;
  caption: ReactNode;
  date: ReactNode;
  children?: ReactNode;
}) => (
  <li className={styles[tense]} aria-current={tense === 'today' ? 'date' : undefined}>
    <span className={styles.caption}>{caption}</span> <span className={styles.date}>{date}</span>
    {children}
  </li>
);
