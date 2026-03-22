import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import GeneralSettings from '../GeneralSettings';

vi.mock('@/components/settings/componentsForSettings/HeaderForSettings', () => ({
  default: () => <div data-testid="settings-header">Header</div>
}));
vi.mock('@/components/settings/componentsForSettings/SettingsContentLayout', () => ({
  default: ({ children }: any) => <div data-testid="settings-layout">{children}</div>
}));

describe('General Settings Page', () => {
  it('renders the core layout and header successfully', () => {
    render(<GeneralSettings />);
    expect(screen.getByTestId('settings-layout')).toBeInTheDocument();
    expect(screen.getByTestId('settings-header')).toBeInTheDocument();
  });
});
