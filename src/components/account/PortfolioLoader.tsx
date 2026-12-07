import { Shimmer } from '../common/shimmer/Shimmer';
import { ShimmerTable } from '../common/shimmer/ShimmerTable';

const SectionLoader = ({ rows }: { rows: number }) => (
  <>
    <div className="mt-5 mb-4" style={{ maxWidth: '160px' }}>
      <Shimmer height={28} />
    </div>
    <ShimmerTable rows={rows} />
  </>
);

export const PortfolioLoader = () => (
  <div data-testid="portfolio-loader" aria-busy="true">
    <SectionLoader rows={3} />
    <SectionLoader rows={2} />
  </div>
);

export const SavingsFundStatementLoader = () => (
  <div data-testid="savings-fund-statement-loader" aria-busy="true">
    <SectionLoader rows={2} />
  </div>
);
