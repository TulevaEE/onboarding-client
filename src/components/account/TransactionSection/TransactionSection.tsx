import React from 'react';

import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router-dom';
import sumBy from 'lodash/sumBy';
import { useFunds, useMe, useSourceFunds, useTransactions } from '../../common/apiHooks';
import Table from '../../common/table';
import { Euro } from '../../common/Euro';
import { Shimmer } from '../../common/shimmer/Shimmer';
import { ShimmerTable } from '../../common/shimmer/ShimmerTable';
import { formatDate } from '../../common/dateFormatter';
import { isActingAsSelf, isMinorActingAsSelf } from '../../common/utils';
import { Breakpoint, TableColumn } from '../../common/table/Table';
import { getOtherTransactionPages } from './getOtherTransactionPages';
import { signedUnits } from '../../common/transactions';
import { Units, UnitsRoundingNote } from '../../common/Units';
import { payerOf } from './payer';
import { TranslationKey } from '../../translations';

const TRANSACTION_ROWS_SHOWN_WHILE_LOADING = 5;

export const TransactionSection: React.FunctionComponent<{
  limit?: number;
  pillar?: number | null;
  children?: React.ReactNode;
  allTransactionsPath?: string;
  emptyMessageId?: TranslationKey;
}> = ({ limit, pillar, children, allTransactionsPath, emptyMessageId }) => {
  const { data: transactions = [], isLoading: transactionsLoading } = useTransactions();
  const { data: funds = [], isLoading: fundsLoading } = useFunds();
  const { data: user, isLoading: userLoading } = useMe();
  const isMinor = isMinorActingAsSelf(user);
  const rendersOtherPages = pillar !== undefined && !allTransactionsPath;
  const { data: heldFunds = [] } = useSourceFunds(undefined, undefined, {
    enabled: isMinor && rendersOtherPages,
  });

  if (
    transactionsLoading ||
    fundsLoading ||
    userLoading ||
    !Array.isArray(transactions) ||
    !Array.isArray(funds)
  ) {
    return (
      <section className="mt-5" data-testid="transactions-loader" aria-busy="true">
        <div className="mt-5 mb-4" style={{ maxWidth: '240px' }}>
          <Shimmer height={32} />
        </div>
        <ShimmerTable rows={(limit ?? TRANSACTION_ROWS_SHOWN_WHILE_LOADING) + 1} />
      </section>
    );
  }

  if (!funds.length) {
    return <></>;
  }

  let fundTransactions = transactions.map((transaction) => {
    const fund = funds.find((fnd) => fnd.isin === transaction.isin);
    return {
      ...transaction,
      fundName: fund?.name,
      pillar: fund?.pillar,
    };
  });

  if (pillar !== undefined) {
    fundTransactions = fundTransactions.filter((transaction) => transaction.pillar === pillar);
  }

  const showsPayer = isMinor && pillar === null;
  const minorsFundsWithPages = [
    ...funds.filter((fund) => fund.pillar === null),
    ...heldFunds.filter((fund) => fund.pillar === 3),
  ];
  const otherPages = getOtherTransactionPages(
    pillar,
    isMinor ? minorsFundsWithPages : funds,
    isActingAsSelf(user),
  );

  const amountSum = sumBy(fundTransactions, (transaction) => transaction.amount);

  const hasPensionTransactions = fundTransactions.some((transaction) => transaction.pillar);

  const unitsColumn = (() => {
    if (limit) {
      return [];
    }
    const allSameFund =
      fundTransactions.length > 0 && new Set(fundTransactions.map((t) => t.isin)).size === 1;
    const unitsSum = sumBy(fundTransactions, signedUnits);
    return [
      {
        title: <FormattedMessage id="transactions.columns.units.title" />,
        dataIndex: 'units',
        hideOnBreakpoint: ['xs', 'sm'] as Breakpoint[],
        ...(allSameFund && {
          footer: <Units units={unitsSum} />,
        }),
      },
    ];
  })();

  const columns: TableColumn[] = [
    {
      title: <FormattedMessage id="transactions.columns.date.title" />,
      dataIndex: 'date',
      align: 'right',
      ...(!limit && { footer: <FormattedMessage id="transactions.columns.date.footer" /> }),
    },
    ...(hasPensionTransactions
      ? [
          {
            title: <FormattedMessage id="transactions.columns.entity.title" />,
            dataIndex: 'type',
            align: 'left' as const,
            hideOnBreakpoint: ['xs', 'sm'] as Breakpoint[],
          },
        ]
      : []),
    {
      title: <FormattedMessage id="transactions.columns.fund.title" />,
      dataIndex: 'fund',
      width: 100,
      align: 'left',
      ...(showsPayer && { hideOnBreakpoint: ['xs', 'sm'] as Breakpoint[] }),
    },
    ...(showsPayer
      ? [
          {
            title: <FormattedMessage id="transactions.columns.payer.title" />,
            dataIndex: 'payer',
            align: 'left' as const,
          },
        ]
      : []),
    ...unitsColumn,
    {
      title: <FormattedMessage id="transactions.columns.amount.title" />,
      dataIndex: 'amount',
      ...(!limit && { footer: <Euro amount={amountSum} /> }),
    },
  ];

  let dataSource = fundTransactions
    .sort((transaction1, transaction2) => transaction2.time.localeCompare(transaction1.time))
    .flatMap((transaction, index) => {
      const previousTransaction = fundTransactions[index - 1];
      const previousYear = new Date(previousTransaction?.time || '9999-12-31').getUTCFullYear();
      const currentYear = new Date(transaction.time).getUTCFullYear();
      const date = formatDate(transaction.time);
      const payer = showsPayer && payerOf(transaction);
      return [
        ...(!limit && previousYear > currentYear
          ? [
              {
                date: <strong>{currentYear}</strong>,
                key: currentYear.toString(),
              },
            ]
          : []),
        {
          type:
            transaction.type === 'CONTRIBUTION_CASH_WORKPLACE' ? (
              <FormattedMessage id="transactions.workplace" />
            ) : (
              <FormattedMessage id="transactions.personal" />
            ),
          date:
            !limit && transaction.id ? (
              <Link to={`/transaction/${transaction.id}`} className="text-nowrap">
                {date}
              </Link>
            ) : (
              <span className="text-nowrap">{date}</span>
            ),
          fund: <span>{transaction.fundName}</span>,
          ...(payer && { payer: <span className="text-sm-nowrap">{payer}</span> }),
          ...(!limit &&
            transaction.units != null && {
              units: <Units units={signedUnits(transaction)} />,
            }),
          amount: <Euro amount={transaction.amount} />,
          key: transaction.time,
        },
      ];
    });

  if (limit) {
    dataSource = dataSource.slice(0, limit);
  }

  if (!dataSource.length && limit) {
    return emptyMessageId ? (
      <section className="mt-5">
        <h2 className="mt-5 mb-4">{children || <FormattedMessage id="transactions.title" />}</h2>
        <p className="text-body-secondary">
          <FormattedMessage id={emptyMessageId} />
        </p>
      </section>
    ) : (
      <></>
    );
  }

  return (
    <section className="mt-5">
      {!rendersOtherPages ? (
        <div className="mt-5 mb-4 d-flex flex-wrap column-gap-3 row-gap-2 align-items-baseline justify-content-between">
          <h2 className="m-0">{children || <FormattedMessage id="transactions.title" />}</h2>
          <Link className="icon-link" to={allTransactionsPath ?? '/2nd-pillar-transactions'}>
            <FormattedMessage id="transactions.seeAll" />
          </Link>
        </div>
      ) : (
        <div className="mt-5 mb-4 d-flex flex-md-row flex-column align-items-baseline justify-content-between">
          <h2 className="m-0">{children || <FormattedMessage id="transactions.title" />}</h2>
          <div className="d-flex gap-3">
            {otherPages.map((page) => (
              <Link key={page.path} className="icon-link" to={page.path}>
                <FormattedMessage id={page.labelId} />
              </Link>
            ))}
          </div>
        </div>
      )}
      <Table columns={columns} dataSource={dataSource} />
      {!limit && (
        <UnitsRoundingNote
          units={fundTransactions.flatMap(({ units }) => (units == null ? [] : [units]))}
          className="mt-3 d-none d-md-block"
        />
      )}
    </section>
  );
};
