import { shallow } from 'enzyme';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { rest } from 'msw';
import { createBrowserHistory } from 'history';
import { Link } from 'react-router-dom';
import { StatusBoxRow } from './StatusBoxRow';
import { StatusBoxEmphasisProvider } from '../statusBoxEmphasis';
import { createDefaultStore, login, renderWrapped } from '../../../../test/utils';
import { initializeConfiguration } from '../../../config/config';
import { useTestBackendsExcept } from '../../../../test/backend';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Status Box Row', () => {
  let component: any;

  beforeEach(() => {
    component = shallow(<StatusBoxRow />);
  });

  it('renders the name', () => {
    const displayName = <span>i am a name</span>;
    component.setProps({ name: displayName });
    expect(component.contains(displayName)).toBe(true);
  });

  it('renders action button if row status not ok', () => {
    const action = <span>do next</span>;
    component.setProps({ showAction: true, children: action });
    expect(component.contains(action)).toBe(true);
  });

  it('renders given lines of text', () => {
    component.setProps({ lines: ['aa', 'bb'] });
    expect(component.contains('aa')).toBe(true);
    expect(component.contains('bb')).toBe(true);
  });
});

describe('Status Box Row emphasis', () => {
  const renderRow = (emphasis?: 'primary' | 'secondary') =>
    render(
      <StatusBoxEmphasisProvider value={emphasis}>
        <StatusBoxRow name="II pillar" lines={['first line', 'second line']} showAction>
          <a href="/somewhere" className="btn btn-primary">
            act
          </a>
        </StatusBoxRow>
      </StatusBoxEmphasisProvider>,
    );

  it('renders both lines and a filled action without emphasis', () => {
    renderRow();

    expect(screen.getByText('second line')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'act' })).toHaveClass('btn-primary');
    expect(screen.getByTestId('status-box-row')).not.toHaveClass('secondary');
  });

  it('highlights the row when emphasized as primary', () => {
    renderRow('primary');

    expect(screen.getByTestId('status-box-row')).toHaveClass('primary');
    expect(screen.getByText('second line')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'act' })).toHaveClass('btn-primary');
  });

  it('dims the row and outlines the action when emphasized as secondary, keeping every line', () => {
    renderRow('secondary');

    expect(screen.getByTestId('status-box-row')).toHaveClass('secondary');
    expect(screen.getByText('first line')).toBeInTheDocument();
    expect(screen.getByText('second line')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'act' })).toHaveClass('btn-outline-primary');
    expect(screen.getByRole('link', { name: 'act' })).not.toHaveClass('btn-primary');
  });
});

describe('Status Box Row action click tracking', () => {
  const clicks: Record<string, unknown>[] = [];

  beforeEach(() => {
    clicks.length = 0;
    initializeConfiguration();
    useTestBackendsExcept(server, ['trackedEvents']);
    server.use(
      rest.post('http://localhost/v1/t', (req, res, ctx) => {
        const body = req.body as { type: string; data: Record<string, unknown> };
        if (body.type === 'CLICK') {
          clicks.push(body.data);
        }
        return res(ctx.json({}));
      }),
    );
    window.history.pushState({}, '', '/account');
  });

  const showRowWithAction = (to: string) => {
    const history = createBrowserHistory();
    const store = createDefaultStore(history as any);
    login(store);
    renderWrapped(
      <StatusBoxRow name="II pillar" showAction>
        <Link to={to} className="btn btn-primary">
          act
        </Link>
      </StatusBoxRow>,
      history as any,
      store,
    );
    return history;
  };

  it('tracks the route an action leads to, without its query string, and still navigates', async () => {
    const history = showRowWithAction('/2nd-pillar-flow?source=38888888888');

    userEvent.click(screen.getByRole('link', { name: 'act' }));

    expect(history.location.pathname).toBe('/2nd-pillar-flow');

    await waitFor(() =>
      expect(clicks).toEqual([
        { path: '/account', target: 'statusBox.cta', destination: '/2nd-pillar-flow' },
      ]),
    );
  });

  it('masks numeric ids in the route an action leads to', async () => {
    showRowWithAction('/applications/38888888888/cancellation');

    userEvent.click(screen.getByRole('link', { name: 'act' }));

    await waitFor(() =>
      expect(clicks).toEqual([
        {
          path: '/account',
          target: 'statusBox.cta',
          destination: '/applications/:id/cancellation',
        },
      ]),
    );
  });

  it('masks uuids in the route an action leads to', async () => {
    showRowWithAction('/applications/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b/cancellation');

    userEvent.click(screen.getByRole('link', { name: 'act' }));

    await waitFor(() =>
      expect(clicks).toEqual([
        {
          path: '/account',
          target: 'statusBox.cta',
          destination: '/applications/:id/cancellation',
        },
      ]),
    );
  });
});
