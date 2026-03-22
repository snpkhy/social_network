import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SideBarSettings from '../SideBarSettings';
import { useAuth } from '@/hooks/useAuth';
import * as reactRedux from 'react-redux';
import { setActiveSection } from '@/store/settingsSlice';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
  useDispatch: vi.fn(),
}));

vi.mock('@/components/main/BottomNavbar', () => ({
  default: () => <div data-testid="bottom-navbar">BottomNavbar</div>
}));

describe('SideBarSettings', () => {
  const mockDispatch = vi.fn();
  const mockOnItemSelect = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useAuth as any).mockReturnValue({
      user: { username: 'MenuTester', avatarUrl: '', online: true },
      loading: false,
    });
    (reactRedux.useDispatch as any).mockReturnValue(mockDispatch);
    (reactRedux.useSelector as any).mockReturnValue('profile');
  });

  it('renders SidebarUserCard with user data', () => {
    render(<SideBarSettings />);
    expect(screen.getByText('MenuTester')).toBeInTheDocument();
    expect(screen.getByText('В мережі')).toBeInTheDocument();
  });

  it('renders menu items and bottom navbar', () => {
    render(<SideBarSettings />);
    expect(screen.getByText('Профіль')).toBeInTheDocument();
    expect(screen.getByText('Конфіденційність')).toBeInTheDocument();
    expect(screen.getByText('Безпека')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-navbar')).toBeInTheDocument();
  });

  it('dispatches setActiveSection and calls onItemSelect when a menu item is clicked', () => {
    render(<SideBarSettings onItemSelect={mockOnItemSelect} />);

    fireEvent.click(screen.getByText('Конфіденційність'));

    expect(mockDispatch).toHaveBeenCalledWith(setActiveSection('privacy'));
    expect(mockOnItemSelect).toHaveBeenCalled();
  });

  it('dispatches language section correctly', () => {
    render(<SideBarSettings />);
    fireEvent.click(screen.getByText('Мова'));
    expect(mockDispatch).toHaveBeenCalledWith(setActiveSection('language'));
  });
});
