import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { ignoreEventsWhileDetached } from './ignoreEventsWhileDetached';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const fakeContext2d = (canvas: HTMLCanvasElement) =>
  new Proxy({ canvas } as Record<string | symbol, unknown>, {
    get: (target, property) => {
      if (property in target) {
        return target[property];
      }
      if (property === 'measureText') {
        return () => ({ width: 0 });
      }
      return () => undefined;
    },
  });

function NoopResizeObserver() {
  return { observe: () => {}, unobserve: () => {}, disconnect: () => {} };
}

const mutationObserversToRun = () => new Promise((resolve) => setTimeout(resolve, 0));
const nextAnimationFrame = () => new Promise((resolve) => window.requestAnimationFrame(resolve));

describe('ignoreEventsWhileDetached', () => {
  const originalResizeObserver = window.ResizeObserver;
  let page: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let chart: Chart;
  let uncaughtErrors: unknown[];
  const recordUncaughtError = (event: ErrorEvent) => {
    event.preventDefault();
    uncaughtErrors.push(event.error);
  };

  beforeEach(() => {
    window.ResizeObserver = NoopResizeObserver as unknown as typeof ResizeObserver;
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(
      this: HTMLCanvasElement,
    ) {
      return fakeContext2d(this) as unknown as CanvasRenderingContext2D;
    });
    uncaughtErrors = [];
    window.addEventListener('error', recordUncaughtError);

    page = document.createElement('div');
    canvas = document.createElement('canvas');
    page.appendChild(canvas);
    document.body.appendChild(page);
    chart = new Chart(canvas, {
      type: 'bar',
      data: { labels: ['balance'], datasets: [{ label: 'contribution', data: [100] }] },
      options: { responsive: true, animation: false },
      plugins: [ignoreEventsWhileDetached],
    });
  });

  afterEach(() => {
    chart.destroy();
    window.removeEventListener('error', recordUncaughtError);
    window.ResizeObserver = originalResizeObserver;
    jest.restoreAllMocks();
  });

  it('keeps the tooltip from crashing on a pointer event that arrives after the chart leaves the page', async () => {
    chart.tooltip?.setActiveElements([{ datasetIndex: 0, index: 0 }], { x: 0, y: 0 });

    page.remove();
    await mutationObserversToRun();
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 5, clientY: 5 }));
    await nextAnimationFrame();

    expect(uncaughtErrors).toEqual([]);
  });
});
