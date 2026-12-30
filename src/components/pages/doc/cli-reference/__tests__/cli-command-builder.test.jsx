import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import CliCommandBuilder from '../cli-command-builder';

vi.mock('hooks/use-copy-to-clipboard', () => ({
  default: () => ({
    isCopied: false,
    handleCopy: vi.fn(),
  }),
}));

const sampleSpec = {
  command: 'branches create',
  describe: 'Create a branch',
  positionals: [
    { name: 'branch', describe: 'Optional branch name', type: 'string', required: false },
  ],
  options: [
    {
      name: 'project-id',
      alias: null,
      type: 'string',
      describe: 'Project ID',
      required: true,
      default: undefined,
      defaultText: null,
      choices: null,
    },
    {
      name: 'name',
      alias: 'n',
      type: 'string',
      describe: 'Branch name',
      required: false,
      default: undefined,
      defaultText: null,
      choices: null,
    },
  ],
  globalOptions: [
    {
      name: 'output',
      alias: 'o',
      type: 'string',
      describe: 'Set output format',
      required: false,
      default: 'table',
      defaultText: null,
      choices: ['json', 'yaml', 'table'],
    },
  ],
};

describe('CliCommandBuilder', () => {
  it('stays collapsed by default and opens on click', () => {
    render(<CliCommandBuilder spec={sampleSpec} />);

    const toggle = screen.getByRole('button', { name: 'Build command' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('cli-builder-output')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('cli-builder-output')).toHaveTextContent(
      'neon branches create --project-id <project-id>'
    );
  });

  it('updates live command when options, binary, and global output format change', () => {
    render(<CliCommandBuilder spec={sampleSpec} />);
    fireEvent.click(screen.getByRole('button', { name: 'Build command' }));

    fireEvent.change(screen.getByPlaceholderText('Enter project-id'), {
      target: { value: 'proj-123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Enter name'), {
      target: { value: 'staging env' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'npx neonctl' }));
    fireEvent.click(screen.getByRole('button', { name: /\+ Global options/i }));
    fireEvent.change(screen.getByLabelText('--output', { selector: 'select' }), {
      target: { value: 'json' },
    });

    const output = screen.getByTestId('cli-builder-output').textContent;
    expect(output).toContain('npx neonctl branches create');
    expect(output).toContain('--project-id proj-123');
    expect(output).toContain("--name 'staging env'");
    expect(output).toContain('--output json');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByTestId('cli-builder-output')).toHaveTextContent(
      'neon branches create --project-id <project-id>'
    );
  });
});
