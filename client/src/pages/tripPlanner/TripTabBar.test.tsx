import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '../../../tests/helpers/render';
import { TripTabBar } from './TripTabBar';

const tabs = [
  { id: 'plan', label: 'Plan' },
  { id: 'files', label: 'Files' },
];

describe('TripTabBar', () => {
  it('shows the album link only when the trip has one and reports tab changes', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <TripTabBar tabs={tabs} activeTab="plan" onChange={onChange} albumUrl="https://photos.example/a" />
    );
    expect(screen.getByRole('link', { name: /album/i })).toHaveAttribute('href', 'https://photos.example/a');
    await userEvent.click(screen.getByRole('button', { name: 'Files' }));
    expect(onChange).toHaveBeenCalledWith('files');
    rerender(<TripTabBar tabs={tabs} activeTab="plan" onChange={onChange} albumUrl={null} />);
    expect(screen.queryByRole('link', { name: /album/i })).toBeNull();
  });
});
