import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';
import { setupServer } from 'msw/node';
import { initializeConfiguration, updateLanguage } from '../../../config/config';
import { getAuthentication } from '../../../common/authenticationManager';
import { anAuthenticationManager } from '../../../common/authenticationManagerFixture';
import { renderWrapped } from '../../../../test/utils';
import {
  connectedAppsBackend,
  pendingOnboardingsBackend,
  rolesBackend,
  savingsFundPersonOnboardingStatusBackend,
  switchRoleBackend,
  userBackend,
} from '../../../../test/backend';
import { mockMinor, mockUser } from '../../../../test/backend-responses';
import { Role } from '../../../common/apiModels';
import { RoleSwitcher } from './RoleSwitcher';
import { isInsidePii } from '../../../tracking/piiMarkup';
import { usePendingOnboardings, useRoles } from '../../../common/apiHooks';
import { useConnectedApps } from '../../../security/connectedApps/connectedApps.api';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const personalRole: Role = { type: 'PERSON', code: '39001011234', name: 'John Doe' };
const companyRole: Role = { type: 'LEGAL_ENTITY', code: '12345678', name: 'Test OÜ' };
const multipleRoles = [personalRole, companyRole];

const MENU_DATA_ARRIVED = 'menu data arrived';

const MenuDataArrived = () => {
  const { data: roles } = useRoles();
  const { data: pendingOnboardings } = usePendingOnboardings();
  const { data: connectedApps } = useConnectedApps();
  return roles && pendingOnboardings && connectedApps ? <p>{MENU_DATA_ARRIVED}</p> : null;
};

function renderRoleSwitcherWithMenuDataProbe() {
  renderWrapped(
    <>
      <RoleSwitcher userName="John Doe" onLogout={jest.fn()} />
      <MenuDataArrived />
    </>,
  );
}

function renderRoleSwitcher(onRoleSwitch?: () => void, onLogout: () => void = jest.fn()) {
  renderWrapped(
    <RoleSwitcher userName="John Doe" onRoleSwitch={onRoleSwitch} onLogout={onLogout} />,
  );
}

function dropdownItems() {
  return Array.from(document.querySelectorAll<HTMLElement>('.dropdown-item'));
}

function dropdownMenuPanel() {
  return document.querySelector('.dropdown-menu');
}

function menuRows() {
  return Array.from(dropdownMenuPanel()?.children ?? []);
}

const DIVIDER = '──';

function menuOutline() {
  const dividers: Element[] = screen.getAllByRole('separator');
  return menuRows().map((row) => (dividers.includes(row) ? DIVIDER : row.textContent));
}

function iconsInToggleAndMenu() {
  return Array.from(document.querySelectorAll('.dropdown svg'));
}

function iconOf(row: HTMLElement) {
  return row.querySelector('svg');
}

async function openDropdownAndGetCompanyItem() {
  const toggle = await screen.findByRole('button', { name: /John Doe/i });
  userEvent.click(toggle);

  return screen.findByRole('button', { name: 'Test OÜ' });
}

function setupSwitchFlow() {
  rolesBackend(server, multipleRoles);
  userBackend(server, { role: personalRole });
  return switchRoleBackend(server);
}

beforeEach(() => {
  initializeConfiguration();
  getAuthentication().update(anAuthenticationManager());
  pendingOnboardingsBackend(server);
  connectedAppsBackend(server);
  savingsFundPersonOnboardingStatusBackend(server);
});

describe('RoleSwitcher', () => {
  describe('opening a new account', () => {
    it('offers opening a new account even when there is only one role', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toHaveAttribute('href', '/savings-fund/onboarding');
    });

    it('does not offer opening a new account to a person we have refused', async () => {
      savingsFundPersonOnboardingStatusBackend(server, 'REJECTED');
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();
      await waitFor(() =>
        expect(
          screen.queryByRole('link', { name: 'Open an account for a child or company' }),
        ).not.toBeInTheDocument(),
      );
      expect(menuOutline()).toEqual(['My account', 'Security', 'Eesti keeles', DIVIDER, 'Log out']);
    });

    it('keeps the accounts a refused person already has apart from logging out', async () => {
      savingsFundPersonOnboardingStatusBackend(server, 'REJECTED');
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();
      await waitFor(() =>
        expect(menuOutline()).toEqual([
          'My account',
          'Security',
          'Eesti keeles',
          DIVIDER,
          'Switch account',
          'John Doe',
          'Test OÜ',
          DIVIDER,
          'Log out',
        ]),
      );
    });

    it('reaches the open-new-account link with arrow keys', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      const toggle = await screen.findByRole('button', { name: /John Doe/i });
      toggle.focus();
      userEvent.type(toggle, '{arrowup}', { skipClick: true });
      await waitFor(() => expect(screen.getByRole('link', { name: 'Log out' })).toHaveFocus());
      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toBeInTheDocument();

      userEvent.type(screen.getByRole('link', { name: 'Log out' }), '{arrowup}', {
        skipClick: true,
      });

      await waitFor(() =>
        expect(
          screen.getByRole('link', { name: 'Open an account for a child or company' }),
        ).toHaveFocus(),
      );
    });
  });

  describe('now that the header collapsed into this menu', () => {
    it('groups the roles under a switch-account heading', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByText('Switch account')).toBeInTheDocument();
    });

    it('leaves out switching accounts when there is no other account to switch to', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Switch account')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'John Doe' })).not.toBeInTheDocument();
    });

    it('offers switching accounts to a single-account user with a child being onboarded', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });
      pendingOnboardingsBackend(server, [
        { type: 'PERSON', code: '61506150006', name: 'Mari Maasikas' },
      ]);

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByText('Switch account')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'John Doe', current: true })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Mari Maasikas' })).toBeInTheDocument();
    });

    it('puts security and the language choice below my account and sets logging out apart at the end', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();

      expect(menuOutline()).toEqual([
        'My account',
        'Security',
        'Eesti keeles',
        DIVIDER,
        'Switch account',
        'John Doe',
        'Test OÜ',
        'Open an account for a child or company',
        DIVIDER,
        'Log out',
      ]);
    });

    it('keeps the same three groups when there is no other account to switch to', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();

      expect(menuOutline()).toEqual([
        'My account',
        'Security',
        'Eesti keeles',
        DIVIDER,
        'Open an account for a child or company',
        DIVIDER,
        'Log out',
      ]);
    });

    it('links my account to the account page', async () => {
      updateLanguage('et');
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(screen.getByRole('link', { name: 'My account' })).toHaveAttribute('href', '/account');
    });

    it('keeps the English language choice on the my account link', async () => {
      updateLanguage('en');
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(screen.getByRole('link', { name: 'My account' })).toHaveAttribute(
        'href',
        '/account?language=en',
      );
    });

    it('asks for the connected apps as the header loads, so the security row is ready before the menu opens', async () => {
      const connectedApps = connectedAppsBackend(server);
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      expect(await screen.findByRole('button', { name: /John Doe/i })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      await waitFor(() => expect(connectedApps.listingsAskedFor()).toBeGreaterThan(0));
    });

    it('leaves security out of the menu until the person has connected an app', async () => {
      connectedAppsBackend(server, []);
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toBeInTheDocument();

      expect(menuOutline()).toEqual([
        'My account',
        'Eesti keeles',
        DIVIDER,
        'Open an account for a child or company',
        DIVIDER,
        'Log out',
      ]);
    });

    it('leaves security out of the menu when the connected apps cannot be loaded', async () => {
      server.use(
        rest.get('http://localhost/v1/me/connected-apps', (req, res, ctx) => res(ctx.status(500))),
      );
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(
        await screen.findByRole('link', { name: 'Open an account for a child or company' }),
      ).toBeInTheDocument();

      expect(screen.queryByRole('link', { name: 'Security' })).not.toBeInTheDocument();
    });

    it('links security to the security page', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('link', { name: 'Security' })).toHaveAttribute(
        'href',
        '/security',
      );
    });

    it('logs the user out from the menu', async () => {
      setupSwitchFlow();
      const onLogout = jest.fn();

      renderRoleSwitcher(undefined, onLogout);

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      userEvent.click(screen.getByRole('link', { name: 'Log out' }));

      expect(onLogout).toHaveBeenCalledTimes(1);
    });

    it('still lets the user log out when loading the roles fails', async () => {
      server.use(rest.get('http://localhost/v1/me/roles', (req, res, ctx) => res(ctx.status(500))));
      userBackend(server, { role: personalRole });
      const onLogout = jest.fn();

      renderRoleSwitcher(undefined, onLogout);

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(screen.getByRole('link', { name: 'My account' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Eesti keeles' })).toBeInTheDocument();
      expect(screen.queryByText('Switch account')).not.toBeInTheDocument();

      userEvent.click(screen.getByRole('link', { name: 'Log out' }));

      await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1));
    });

    it('offers the other language from inside the menu', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(screen.getByRole('link', { name: 'Eesti keeles' })).toHaveAttribute(
        'href',
        '/?language=et',
      );
    });
  });

  describe('telling the accounts in the menu apart', () => {
    const childRole: Role = { type: 'PERSON', code: '61506150006', name: 'Mari Maasikas' };

    it('gives a child you represent the child icon, not the person icon', async () => {
      rolesBackend(server, [personalRole, childRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByTestId('role-icon-child')).toBeInTheDocument();
    });

    it('gives a company the company icon', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByTestId('role-icon-legal-entity')).toBeInTheDocument();
    });

    function serveRolelessLogin(personalCode: string) {
      let userServed = false;
      server.use(
        rest.get('http://localhost/v1/me', (req, res, ctx) => {
          userServed = true;
          return res(ctx.json({ ...mockUser, personalCode, role: undefined }));
        }),
      );
      return () => waitFor(() => expect(userServed).toBe(true));
    }

    it('stands for the person it belongs to when the backend gives no role', async () => {
      rolesBackend(server, multipleRoles);
      const backend = switchRoleBackend(server);
      const userIsServed = serveRolelessLogin(personalRole.code);

      const onRoleSwitch = jest.fn();
      renderRoleSwitcher(onRoleSwitch);

      await userIsServed();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(
        await screen.findByRole('button', { name: 'John Doe', current: true }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Test OÜ' })).not.toHaveAttribute('aria-current');

      userEvent.click(screen.getByRole('button', { name: 'John Doe', current: true }));

      await waitFor(() => expect(dropdownItems()).toHaveLength(0));
      expect(backend.switchedRole).toBeNull();
      expect(onRoleSwitch).not.toHaveBeenCalled();
    });

    it('marks nothing as current for a roleless login matching none of the accounts', async () => {
      rolesBackend(server, multipleRoles);
      const userIsServed = serveRolelessLogin('48888888888');

      renderRoleSwitcher();

      await userIsServed();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('button', { name: 'John Doe' })).not.toHaveAttribute(
        'aria-current',
      );
      expect(screen.getByRole('button', { name: 'Test OÜ' })).not.toHaveAttribute('aria-current');
      expect(screen.getByRole('link', { name: 'Log out' })).toBeInTheDocument();
    });

    it('marks the account you are currently acting as', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: companyRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /Test OÜ/i }));

      expect(
        await screen.findByRole('button', { name: 'Test OÜ', current: true }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'John Doe' })).not.toHaveAttribute('aria-current');
    });
  });

  describe('as a control people can recognise', () => {
    it('names the toggle as an account menu rather than only the account holder', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      expect(await screen.findByRole('button', { name: /account menu/i })).toBeInTheDocument();
    });

    it('marks the toggle with a person icon while acting as yourself', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      expect(await screen.findByTestId('active-role-icon-person')).toBeInTheDocument();
      expect(screen.queryByTestId('active-role-icon-legal-entity')).not.toBeInTheDocument();
    });

    it('swaps to a company icon while acting as a company', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: companyRole });

      renderRoleSwitcher();

      expect(await screen.findByTestId('active-role-icon-legal-entity')).toBeInTheDocument();
      expect(screen.queryByTestId('active-role-icon-person')).not.toBeInTheDocument();
    });

    it('keeps the toggle icon apart from the icon of the row it repeats', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();

      expect(screen.getByTestId('role-icon-person')).toBeInTheDocument();
      expect(screen.getByTestId('active-role-icon-person')).toBeInTheDocument();
    });

    it('truncates a long account name in the toggle so the header fits a phone screen', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      expect(await screen.findByRole('button', { name: /John Doe/i })).toHaveClass('mw-100');
      expect(screen.getByText('John Doe')).toHaveClass('text-truncate');
    });

    it('draws every icon in the toggle and the menu from one icon set', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();

      const icons = iconsInToggleAndMenu();
      expect(icons).not.toHaveLength(0);
      icons.forEach((icon) => expect(icon).toHaveAttribute('viewBox', '0 0 256 256'));
    });

    it('colours the account and action icons in the menu alike', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();

      const rowIcons = [
        screen.getByRole('link', { name: 'My account' }),
        screen.getByRole('link', { name: 'Security' }),
        screen.getByRole('button', { name: 'John Doe' }),
        screen.getByRole('button', { name: 'Test OÜ' }),
        screen.getByRole('link', { name: 'Eesti keeles' }),
        screen.getByRole('link', { name: 'Log out' }),
      ].map(iconOf);
      rowIcons.forEach((icon) => expect(icon).toHaveClass('text-body-secondary'));
    });

    it('shows the toggle pressed while the menu is open', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      const toggle = await screen.findByRole('button', { name: /John Doe/i });
      expect(toggle).not.toHaveClass('show');

      userEvent.click(toggle);

      expect(toggle).toHaveClass('show');
    });

    it('hangs the menu off the right edge of the toggle so a phone screen fits it', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: personalRole });

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();

      const menu = dropdownMenuPanel();
      expect(menu).toHaveClass('dropdown-menu-end');
      expect(menu).toHaveStyle({ minWidth: 'min(19rem, calc(100vw - 2rem))' });
    });

    it('keeps a long account name inside the viewport instead of widening the menu', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();

      expect(dropdownMenuPanel()).toHaveStyle({ maxWidth: 'calc(100vw - 2rem)' });
      dropdownItems().forEach((item) => expect(item).toHaveClass('text-wrap'));
    });

    it('balances a wrapping row so no word is left alone on its last line', async () => {
      setupSwitchFlow();

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
      expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();

      dropdownItems().forEach((item) => expect(item).toHaveClass('text-balance'));
    });
  });

  describe('for someone under 18 looking at their own account', () => {
    beforeEach(() => {
      rolesBackend(server, [mockMinor.role]);
      userBackend(server, mockMinor);
    });

    it('offers only their account, the language and logging out', async () => {
      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /Mari Maasikas/ }));
      expect(await screen.findByRole('link', { name: 'Log out' })).toBeInTheDocument();

      expect(menuOutline()).toEqual(['My account', 'Eesti keeles', DIVIDER, 'Log out']);
    });

    it('leaves security out even when an app is connected', async () => {
      const connectedApps = connectedAppsBackend(server);

      renderRoleSwitcherWithMenuDataProbe();

      userEvent.click(await screen.findByRole('button', { name: /Mari Maasikas/ }));
      expect(await screen.findByText(MENU_DATA_ARRIVED)).toBeInTheDocument();
      expect(connectedApps.listingsAnswered()).toBeGreaterThan(0);

      expect(screen.queryByRole('link', { name: 'Security' })).not.toBeInTheDocument();
    });

    it('offers no other account even when there is a second role or a child being onboarded', async () => {
      rolesBackend(server, [mockMinor.role, companyRole]);
      pendingOnboardingsBackend(server, [
        { type: 'PERSON', code: '61506150006', name: 'Juku Maasikas' },
      ]);

      renderRoleSwitcherWithMenuDataProbe();

      userEvent.click(await screen.findByRole('button', { name: /Mari Maasikas/ }));
      expect(await screen.findByText(MENU_DATA_ARRIVED)).toBeInTheDocument();

      expect(screen.queryByText('Switch account')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Test OÜ' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Juku Maasikas' })).not.toBeInTheDocument();
    });

    it('does not offer opening an account for someone else', async () => {
      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /Mari Maasikas/ }));
      expect(await screen.findByRole('link', { name: 'Log out' })).toBeInTheDocument();

      expect(
        screen.queryByRole('link', { name: 'Open an account for a child or company' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('with a child the other parent is onboarding', () => {
    const pendingChild = { type: 'PERSON' as const, code: '61506150006', name: 'Mari Maasikas' };

    it('marks every name in the toggle and the menu as personal data for analytics', async () => {
      rolesBackend(server, multipleRoles);
      userBackend(server, { role: personalRole });
      pendingOnboardingsBackend(server, [pendingChild]);

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(isInsidePii(await screen.findByText('Mari Maasikas'))).toBe(true);
      expect(isInsidePii(screen.getByText('Test OÜ'))).toBe(true);
      expect(screen.getAllByText('John Doe')).toHaveLength(2);
      expect(screen.getAllByText('John Doe').every(isInsidePii)).toBe(true);
    });

    it('offers the child by name as a link into the child onboarding flow', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });
      pendingOnboardingsBackend(server, [pendingChild]);

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('link', { name: 'Mari Maasikas' })).toHaveAttribute(
        'href',
        '/savings-fund/onboarding/child',
      );
    });

    it('opens the dropdown for a single-role user solely because a pending child exists', async () => {
      rolesBackend(server, [personalRole]);
      userBackend(server, { role: personalRole });
      pendingOnboardingsBackend(server, [pendingChild]);

      renderRoleSwitcher();

      userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));

      expect(await screen.findByRole('link', { name: 'Mari Maasikas' })).toBeInTheDocument();
    });
  });

  it('renders a dropdown button when there are multiple roles', async () => {
    rolesBackend(server, multipleRoles);
    userBackend(server, { role: personalRole });

    renderRoleSwitcher();

    expect(await screen.findByRole('button', { name: /John Doe/i })).toBeInTheDocument();
  });

  it('shows all roles in dropdown menu when clicked', async () => {
    rolesBackend(server, multipleRoles);
    userBackend(server, { role: personalRole });

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    userEvent.click(toggle);

    expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'John Doe' })).toBeInTheDocument();
  });

  it('closes the dropdown when clicking a role', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const companyItem = await openDropdownAndGetCompanyItem();
    userEvent.click(companyItem);

    expect(dropdownItems()).toHaveLength(0);
  });

  it('closes the dropdown when clicking outside', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    userEvent.click(toggle);

    await waitFor(() => expect(dropdownItems()).not.toHaveLength(0));

    userEvent.click(document.body);

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
  });

  it('closes the dropdown when pressing Escape', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    userEvent.click(toggle);

    await waitFor(() => expect(dropdownItems()).not.toHaveLength(0));

    userEvent.type(toggle, '{esc}', { skipClick: true });

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
  });

  it('opens the dropdown and focuses the first item on ArrowDown', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowdown}', { skipClick: true });

    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());
  });

  it('opens the dropdown and focuses the last item on ArrowUp', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowup}', { skipClick: true });

    await waitFor(() => {
      const items = dropdownItems();
      expect(items[items.length - 1]).toHaveFocus();
    });
  });

  it('moves focus between items with arrow keys and wraps around', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowdown}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());
    expect(await screen.findByRole('button', { name: 'Test OÜ' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Security' })).toBeInTheDocument();

    userEvent.type(dropdownItems()[0], '{arrowdown}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[1]).toHaveFocus());

    userEvent.type(dropdownItems()[1], '{arrowup}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());
    userEvent.type(dropdownItems()[0], '{arrowup}', { skipClick: true });
    await waitFor(() => {
      const items = dropdownItems();
      expect(items[items.length - 1]).toHaveFocus();
    });

    const items = dropdownItems();
    userEvent.type(items[items.length - 1], '{arrowdown}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());
  });

  it('returns focus to the toggle when closing with Escape', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowdown}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());

    userEvent.type(dropdownItems()[0], '{esc}', { skipClick: true });

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
    expect(toggle).toHaveFocus();
  });

  it('returns focus to the toggle when activating the role you are already acting as', async () => {
    const backend = setupSwitchFlow();

    renderRoleSwitcher();

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowdown}', { skipClick: true });
    await waitFor(() => expect(dropdownItems()[0]).toHaveFocus());

    const currentRow = await screen.findByRole('button', { name: 'John Doe', current: true });
    currentRow.focus();
    userEvent.type(currentRow, '{enter}', { skipClick: true });

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
    expect(toggle).toHaveFocus();
    expect(backend.switchedRole).toBeNull();
  });

  it('closes the dropdown when focus leaves via Tab', async () => {
    setupSwitchFlow();

    renderWrapped(
      <>
        <RoleSwitcher userName="John Doe" />
        <button type="button">outside</button>
      </>,
    );

    const toggle = await screen.findByRole('button', { name: /John Doe/i });
    toggle.focus();
    userEvent.type(toggle, '{arrowup}', { skipClick: true });
    await waitFor(() => {
      const items = dropdownItems();
      expect(items[items.length - 1]).toHaveFocus();
    });

    userEvent.tab();

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
  });

  it('updates the displayed name after switching role', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const companyItem = await openDropdownAndGetCompanyItem();
    userBackend(server, { role: companyRole });
    userEvent.click(companyItem);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Test OÜ/i })).toBeInTheDocument();
    });
  });

  it('keeps focus on the toggle after switching to another account', async () => {
    setupSwitchFlow();

    renderRoleSwitcher();

    const companyItem = await openDropdownAndGetCompanyItem();
    userBackend(server, { role: companyRole });
    companyItem.focus();
    userEvent.type(companyItem, '{enter}', { skipClick: true });

    await waitFor(() => expect(screen.getByRole('button', { name: /Test OÜ/i })).toHaveFocus());
  });

  it('stays on the current account when switching fails', async () => {
    rolesBackend(server, multipleRoles);
    userBackend(server, { role: personalRole });
    let switchAttempted = false;
    server.use(
      rest.post('http://localhost/v1/me/role', (req, res, ctx) => {
        switchAttempted = true;
        return res(ctx.status(500));
      }),
    );
    const onRoleSwitch = jest.fn();

    renderRoleSwitcher(onRoleSwitch);

    userEvent.click(await openDropdownAndGetCompanyItem());

    await waitFor(() => expect(switchAttempted).toBe(true));
    expect(onRoleSwitch).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /John Doe/i })).toBeInTheDocument();
  });

  it('only closes the menu when clicking the role you are already acting as', async () => {
    const backend = setupSwitchFlow();

    const onRoleSwitch = jest.fn();
    renderRoleSwitcher(onRoleSwitch);

    userEvent.click(await screen.findByRole('button', { name: /John Doe/i }));
    userEvent.click(await screen.findByRole('button', { name: 'John Doe', current: true }));

    await waitFor(() => expect(dropdownItems()).toHaveLength(0));
    expect(backend.switchedRole).toBeNull();
    expect(onRoleSwitch).not.toHaveBeenCalled();
  });

  it('calls switchRole API and onRoleSwitch when selecting a different role', async () => {
    const backend = setupSwitchFlow();

    const onRoleSwitch = jest.fn();
    renderRoleSwitcher(onRoleSwitch);

    const companyItem = await openDropdownAndGetCompanyItem();
    userBackend(server, { role: companyRole });
    userEvent.click(companyItem);

    await waitFor(() => {
      expect(backend.switchedRole).toEqual({ type: 'LEGAL_ENTITY', code: '12345678' });
    });
    await waitFor(() => {
      expect(onRoleSwitch).toHaveBeenCalled();
    });
  });
});
