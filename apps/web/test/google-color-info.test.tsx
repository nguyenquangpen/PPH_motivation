import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { GoogleColorInfo } from '../src/components/GoogleColorInfo';
import { renderWithProviders } from './helpers';

describe('Goal page: Google colour (ticket 24)', () => {
  it('shows the Google color a Goal maps to, without a warning when unique', () => {
    renderWithProviders(<GoogleColorInfo g={{ googleColorId: '11', googleColorShared: false, googleColorSharedWith: [] }} />);
    expect(screen.getByTestId('google-color-info')).toHaveTextContent('Tomato');
    expect(screen.queryByTestId('google-color-warning')).toBeNull();
  });

  it('warns and names the other Goals when the color is shared', () => {
    renderWithProviders(<GoogleColorInfo g={{ googleColorId: '10', googleColorShared: true, googleColorSharedWith: ['Running', 'Reading'] }} />);
    expect(screen.getByTestId('google-color-warning')).toHaveTextContent('Running, Reading');
  });

  it('renders nothing for the system Goal', () => {
    renderWithProviders(<GoogleColorInfo g={{ googleColorId: null, googleColorShared: false, googleColorSharedWith: [] }} />);
    expect(screen.queryByTestId('google-color-info')).toBeNull();
  });
});
