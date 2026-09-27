import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DesktopApp } from './DesktopApp';

beforeEach(() => {
  Object.defineProperty(window, 'openrunable', {
    configurable: true,
    value: { getAppInfo: vi.fn().mockResolvedValue({ name: 'OpenRunable', version: '0.1.0', stage: 'starter' }) }
  });
});

afterEach(() => cleanup());

it('keeps the reference-style chat composer unavailable while product navigation works', async () => {
  const user = userEvent.setup();
  render(<DesktopApp />);

  expect(screen.getByRole('heading', { name: 'What would you like to work on?' })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /Message composer preview/ })).toHaveAttribute('readonly');
  expect(screen.getByRole('button', { name: 'Voice input unavailable' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Search unavailable' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Flow' }));
  expect(screen.getByRole('heading', { name: 'Flow' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Start dictation/ })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Notetaker' }));
  expect(screen.getByRole('heading', { name: 'Notetaker' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Record a meeting/ })).toBeDisabled();
});
