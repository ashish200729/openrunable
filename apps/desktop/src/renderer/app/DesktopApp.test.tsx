import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DesktopApp } from './DesktopApp';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  const flowSetup = {
    platform: 'darwin',
    accessibility: 'not-determined',
    microphone: 'not-determined',
    onboardingDismissed: false,
    plan: 'free',
  };
  Object.defineProperty(window, 'openrunable', {
    configurable: true,
    value: {
      getAppInfo: vi
        .fn()
        .mockResolvedValue({
          name: 'OpenRunable',
          version: '0.1.0',
          stage: 'starter',
        }),
      getFlowSetup: vi.fn().mockResolvedValue(flowSetup),
      requestFlowAccessibility: vi.fn().mockResolvedValue(flowSetup),
      requestFlowMicrophone: vi.fn().mockResolvedValue(flowSetup),
      dismissFlowOnboarding: vi
        .fn()
        .mockResolvedValue({ ...flowSetup, onboardingDismissed: true }),
    },
  });
});

afterEach(() => cleanup());

it('opens the local workspace without sign-in and keeps starter product actions unavailable', async () => {
  const user = userEvent.setup();
  render(<DesktopApp />);

  expect(screen.getByRole('heading', { name: 'What would you like to work on?' })).toBeInTheDocument();
  expect(
    screen.getByRole('textbox', { name: /Message composer preview/ }),
  ).toHaveAttribute('readonly');
  expect(
    screen.getByRole('button', { name: 'Voice input unavailable' }),
  ).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Search unavailable' }),
  ).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Flow' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Do this later' }));
  expect(screen.getByRole('heading', { name: 'Flow' })).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /Start dictation/ }),
  ).toBeDisabled();
  expect(
    await screen.findByRole('button', { name: 'Settings' }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  expect(
    screen.getByRole('heading', { name: 'Flow settings' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Free')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Notetaker' }));
  expect(
    screen.getByRole('heading', { name: 'Notetaker' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: /Record a meeting/ }),
  ).toBeDisabled();
});
