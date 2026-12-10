import PropTypes from 'prop-types';

import Content from 'components/shared/content';
import { extractCommandSpec } from 'utils/cli-command-builder.mjs';

import CliCommandBuilder from './cli-command-builder';
import { getNode, renderUsage, schema } from './renderers';

// Generated synopsis code block for a neonctl command, e.g.
// <CliUsage command="branches create" />. Never emits headings — the
// right-rail ToC only sees markdown headings in the page source.
const CliUsage = ({ command }) => {
  const spec = extractCommandSpec(schema, command);
  return (
    <>
      <Content content={renderUsage(getNode(command), command.trim().split(/\s+/))} />
      {spec && <CliCommandBuilder spec={spec} />}
    </>
  );
};

CliUsage.propTypes = {
  command: PropTypes.string.isRequired,
};

export default CliUsage;
