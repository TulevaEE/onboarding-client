import { Shimmer } from './Shimmer';

const TABLE_ROW_HEIGHT = 41;
const GAP_BETWEEN_ROWS = 8;

export const ShimmerTable = ({ rows }: { rows: number }) => (
  <div className="d-flex flex-column gap-2 pb-2">
    {Array.from({ length: rows }, (_, row) => (
      <Shimmer key={row} height={TABLE_ROW_HEIGHT - GAP_BETWEEN_ROWS} />
    ))}
  </div>
);
