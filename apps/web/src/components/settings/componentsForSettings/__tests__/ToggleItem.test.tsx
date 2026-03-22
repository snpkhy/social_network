import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ToggleItem from '../ToggleItem';

describe('ToggleItem', () => {
  it('renders correctly with label and description', () => {
    render(<ToggleItem label="Active Status" description="Show online" />);
    expect(screen.getByText('Active Status')).toBeInTheDocument();
    expect(screen.getByText('Show online')).toBeInTheDocument();
  });

  it('renders based on defaultValue', () => {
    const { container } = render(<ToggleItem label="Status" defaultValue={true} />);
    const button = container.querySelector('button');
    expect(button).toHaveClass('bg-violet-500');
  });

  it('toggles value when clicked and calls onChange', () => {
    const mockOnChange = vi.fn();
    const { container } = render(<ToggleItem label="Status" defaultValue={false} onChange={mockOnChange} />);
    
    const button = container.querySelector('button');
    expect(button).toBeInTheDocument();
    
    fireEvent.click(button!);
    
    expect(mockOnChange).toHaveBeenCalledWith(true);
    expect(button).toHaveClass('bg-violet-500');
    
    fireEvent.click(button!);
    expect(mockOnChange).toHaveBeenCalledWith(false);
    expect(button).toHaveClass('bg-gray-300');
  });
});
