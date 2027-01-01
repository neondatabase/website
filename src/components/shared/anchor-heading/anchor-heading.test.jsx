import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AnchorHeading from './anchor-heading';

vi.mock('./images/hash.inline.svg', () => ({ default: () => null }));

const H2 = AnchorHeading('h2');

describe('AnchorHeading', () => {
  it('renders the slug id and labels the anchor link with the heading text', () => {
    render(<H2>Create a project</H2>);

    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('id', 'create-a-project');
    expect(screen.getByRole('link', { name: 'Link to Create a project' })).toHaveAttribute(
      'href',
      '#create-a-project'
    );
  });

  it('uses a custom id and leaves it out of the text and link label', () => {
    render(<H2>Restore a branch (#restore)</H2>);

    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveAttribute('id', 'restore');
    expect(heading).toHaveTextContent(/^Restore a branch$/);
    expect(screen.getByRole('link', { name: 'Link to Restore a branch' })).toHaveAttribute(
      'href',
      '#restore'
    );
  });

  it('prefers the id passed by remark-unique-tab-heading-ids', () => {
    render(<H2 id="deploy-api">Deploy</H2>);

    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('id', 'deploy-api');
    expect(screen.getByRole('link', { name: 'Link to Deploy' })).toHaveAttribute(
      'href',
      '#deploy-api'
    );
  });
});
