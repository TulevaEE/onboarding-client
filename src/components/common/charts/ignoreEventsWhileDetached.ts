import { Plugin } from 'chart.js';

// Chart.js destroys dataset controllers when the canvas leaves the page, but still delivers pointer events queued before that to the tooltip.
export const ignoreEventsWhileDetached: Plugin = {
  id: 'ignoreEventsWhileDetached',
  beforeEvent: (chart) => (chart.attached ? undefined : false),
};
