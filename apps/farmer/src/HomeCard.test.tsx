import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider, Card, Title, PrimaryButton } from '@rythulink/ui';

describe('farmer UI components', () => {
  it('renders card and primary button with label', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <Card><Title>Demo Sri Sai Fertilisers</Title></Card>
        <PrimaryButton label="Send order request" />
      </ThemeProvider>,
    );
    expect(screen.getByText('Demo Sri Sai Fertilisers')).toBeTruthy();
    expect(screen.getByText('Send order request')).toBeTruthy();
  });
});
