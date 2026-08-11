import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CollapsiblePanel } from './collapsible-panel';

describe('CollapsiblePanel', () => {
  it('hides and restores its body without unmounting it', async () => {
    const user = userEvent.setup();

    render(
      <CollapsiblePanel title="Panel title">
        <input aria-label="Draft value" defaultValue="kept" />
      </CollapsiblePanel>,
    );

    const input = screen.getByLabelText('Draft value');
    await user.clear(input);
    await user.type(input, 'still here');

    await user.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(input.closest('div')).toHaveStyle({ display: 'none' });

    await user.click(screen.getByRole('button', { name: 'Expand' }));
    expect(screen.getByLabelText('Draft value')).toHaveValue('still here');
  });
});
