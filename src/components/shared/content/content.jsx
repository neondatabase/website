import Image from 'next/image';
import { MDXRemote } from 'next-mdx-remote/rsc';
import PropTypes from 'prop-types';
import remarkGfm from 'remark-gfm';

import AiGatewayModelIndex from 'components/pages/doc/ai-gateway-model-index';
import ApiMethodBadge from 'components/pages/doc/api-method-badge';
import ApiParam from 'components/pages/doc/api-param';
import ApiResourceGrid from 'components/pages/doc/api-resource-grid/api-resource-grid';
import ApiResponse from 'components/pages/doc/api-response';
import Callout from 'components/pages/doc/callout';
import ChatOptions from 'components/pages/doc/chat-options';
import CheckItem from 'components/pages/doc/check-item';
import CheckList from 'components/pages/doc/check-list';
import {
  CliCommandIndex,
  CliUsage,
  CliOptions,
  CliSubcommands,
  CliGlobalOptions,
} from 'components/pages/doc/cli-reference';
import CodeTabs from 'components/pages/doc/code-tabs';
import CommunityBanner from 'components/pages/doc/community-banner';
import { CompactCards } from 'components/pages/doc/compact-cards';
import DefinitionList from 'components/pages/doc/definition-list';
import DemoCards, { DemoCard } from 'components/pages/doc/demo-cards';
import DetailIconCards from 'components/pages/doc/detail-icon-cards';
import DocsLink from 'components/pages/doc/docs-link';
import DocsList from 'components/pages/doc/docs-list';
import Faq, { FaqItem } from 'components/pages/doc/faq';
import IncludeBlock from 'components/pages/doc/include-block';
import InfoBlock from 'components/pages/doc/info-block';
import LinkPreview from 'components/pages/doc/link-preview';
import McpSetupConfigurator from 'components/pages/doc/mcp-setup-configurator';
import PromptBlock from 'components/pages/doc/prompt-block';
import Steps from 'components/pages/doc/steps';
import StickyTable from 'components/pages/doc/sticky-table';
import Tabs from 'components/pages/doc/tabs';
import TabItem from 'components/pages/doc/tabs/tab-item';
import Tag from 'components/pages/doc/tag';
import TechCards from 'components/pages/doc/tech-cards';
import TwinPaths, { QuickPath, GuidedPath, TourCallout } from 'components/pages/doc/twin-paths';
import TwoColumnLayout from 'components/pages/doc/two-column-layout';
import Video from 'components/pages/doc/video';
import YoutubeIframe from 'components/pages/doc/youtube-iframe';
import QuoteBlocksWrapper from 'components/pages/use-case/quote-blocks-wrapper';
import SubscriptionForm from 'components/pages/use-case/subscription-form';
import UseCaseContext from 'components/pages/use-case/use-case-context';
import UseCaseList from 'components/pages/use-case/use-case-list';
import Admonition from 'components/shared/admonition';
import AnchorHeading from 'components/shared/anchor-heading';
import AutoscalingChart from 'components/shared/autoscaling-chart';
import AutoscalingViz from 'components/shared/autoscaling-viz';
import Button from 'components/shared/button';
import CodeBlock from 'components/shared/code-block';
import ComputeCalculator from 'components/shared/compute-calculator';
import CopyPrompt, { AgentPrompt } from 'components/shared/copy-prompt';
// import CtaBlock from 'components/shared/cta-block';
import DocCta from 'components/shared/doc-cta';
import ExternalCode from 'components/shared/external-code';
import GradientBorder from 'components/shared/gradient-border';
import ImageWithCommand from 'components/shared/image-with-command';
import ImageZoom from 'components/shared/image-zoom';
import InlineSvg from 'components/shared/inline-svg';
import LatencyCalculator from 'components/shared/latency-calculator';
import MegaLink from 'components/shared/mega-link';
import Mermaid from 'components/shared/mermaid';
import ProgramForm from 'components/shared/program-form';
import RequestForm from 'components/shared/request-form';
import SponsoredProjects from 'components/shared/sponsored-projects';
import SqlToRestConverter from 'components/shared/sql-to-rest-converter';
import StatBlock from 'components/shared/stat-block';
import StatGroup from 'components/shared/stat-group';
import SubprocessorsForm from 'components/shared/subprocessors-form';
import getCodeProps from 'lib/rehype-code-props';
import openDetails from 'lib/rehype-open-details';
import rehypeTaskListLabels from 'lib/rehype-task-list-labels';
import remarkUniqueTabHeadingIds from 'lib/remark-unique-tab-heading-ids';
import { cn } from 'utils/cn';

import sharedMdxComponents from '../../../../content/docs/shared-content';
import FeatureList from '../feature-list';
import LogosSection from '../grid-features/logos-section';
import QuickLinks from '../quick-links';
import QuoteBlock from '../quote-block';

const sharedComponents = Object.keys(sharedMdxComponents).reduce((acc, key) => {
  acc[key] = (props) => IncludeBlock({ url: sharedMdxComponents[key], ...props });
  return acc;
}, {});

const KNOWN_IMAGE_FLAGS = new Set(['no-border', 'square', 'priority']);

const getHeadingComponent = (heading, withoutAnchorHeading) => {
  if (withoutAnchorHeading) {
    return heading;
  }
  return AnchorHeading(heading);
};

const getComponents = (withoutAnchorHeading, isReleaseNote, isPostgres, isTemplate) => ({
  h2: getHeadingComponent('h2', withoutAnchorHeading),
  h3: getHeadingComponent('h3', withoutAnchorHeading),
  h4: getHeadingComponent('h4', withoutAnchorHeading),
  table: (props) => (
    <div className="table-wrapper">
      <table {...props} />
    </div>
  ),
  undefined: (props) => <>{props.children}</>,
  pre: (props) => {
    const codeElement = props?.children;
    const code = codeElement?.props?.children;
    const className = codeElement?.props?.className || '';

    // Check if this is a mermaid code block
    if (
      codeElement &&
      typeof code === 'string' &&
      className &&
      className.includes('language-mermaid')
    ) {
      return <Mermaid chart={code.trim()} />;
    }

    return <CodeBlock {...props} />;
  },
  a: (props) => <DocsLink {...props} />,
  img: (props) => {
    const { className, title, src, ...rest } = props;

    // AVIF/WebP optimization can flatten PNG/GIF alpha to black; keep originals for local /docs/ rasters.
    const unoptimizedPreserveAlpha =
      typeof src === 'string' && /^\/docs\/.+\.(png|gif)$/i.test(src);

    const flags = typeof title === 'string' ? title.trim().split(/\s+/).filter(Boolean) : [];
    const hasFlag = (flag) => flags.includes(flag);
    const isNoBorder = hasFlag('no-border');
    const isSquare = hasFlag('square');

    const isPriority = hasFlag('priority');
    const titleAttr = flags.every((flag) => KNOWN_IMAGE_FLAGS.has(flag)) ? undefined : title;
    const templateRounding = isTemplate && !isSquare && 'rounded-lg';

    // No zoom on PostgreSQLTutorial Images
    if (!isPostgres) {
      return (
        <ImageZoom src={src}>
          <Image
            className={cn(className, { 'no-border': isNoBorder }, templateRounding)}
            src={src}
            width={704}
            height={447}
            style={{ width: '100%', height: '100%' }}
            title={titleAttr}
            unoptimized={unoptimizedPreserveAlpha}
            priority={isPriority}
            {...rest}
          />
          {isTemplate && (
            <GradientBorder className={templateRounding || 'rounded-none'} withBlend />
          )}
        </ImageZoom>
      );
    }

    return src.includes('?') ? (
      // Authors can use anchor tags to make images float right/left
      <Image
        className={cn(
          className,
          {
            'no-border': isNoBorder || src.includes('alignleft') || src.includes('alignright'),
          },
          { 'float-right clear-left p-4 grayscale filter': src.includes('alignright') },
          { 'float-left clear-right p-4 grayscale filter': src.includes('alignleft') }
        )}
        src={src.split('?')[0]}
        width={100}
        height={100}
        style={{ width: 'auto', height: 'auto', maxWidth: '128px', maxHeight: '128px' }}
        title={titleAttr}
        {...rest}
      />
    ) : (
      <Image
        className={cn(className, { 'no-border': isNoBorder })}
        src={src}
        width={200}
        height={100}
        style={{ width: 'auto', height: 'auto' }}
        title={titleAttr}
        {...rest}
      />
    );
  },
  ApiMethodBadge,
  ApiResourceGrid,
  ApiParam,
  ApiResponse,
  AutoscalingChart,
  AutoscalingViz,
  Button,
  YoutubeIframe,
  DefinitionList,
  FeatureList,
  Admonition,
  Callout,
  CodeTabs,
  DetailIconCards,
  DemoCards,
  DemoCard,
  Faq,
  FaqItem,
  TechCards,
  CompactCards,
  Tag,
  TwinPaths,
  QuickPath,
  GuidedPath,
  TourCallout,
  CommunityBanner,
  QuickLinks,
  QuoteBlock,
  Tabs,
  TabItem,
  InfoBlock,
  LinkPreview,
  DocsList,
  RequestForm,
  SubprocessorsForm,
  ProgramForm,
  LatencyCalculator,
  // TODO: revert to CTA: isTemplate ? CtaBlock : DocCta when design is ready
  CTA: (props) => <DocCta isTemplate={isTemplate} {...props} />,
  QuoteBlocksWrapper,
  UseCaseList,
  UseCaseContext,
  ComputeCalculator,
  SubscriptionForm,
  Video,
  Steps,
  TwoColumnLayout,
  LogosSection,
  ChatOptions,
  StickyTable,
  CheckList,
  CheckItem,
  CliCommandIndex,
  CliUsage,
  CliOptions,
  CliSubcommands,
  CliGlobalOptions,
  ExternalCode: (props) => <ExternalCode {...props} />,
  InlineSvg,
  MegaLink,
  CopyPrompt,
  PromptBlock,
  AgentPrompt,
  ImageWithCommand,
  McpSetupConfigurator,
  SqlToRestConverter,
  StatBlock,
  StatGroup,
  SponsoredProjects,
  AiGatewayModelIndex,
  ...sharedComponents,
});

const Content = ({
  className = null,
  content,
  asHTML = false,
  withoutAnchorHeading = false,
  isReleaseNote = false,
  isPostgres = false,
  isTemplate = false,
  expandDetails = false,
}) => {
  const rootClassName = cn(
    'prose-doc post-content prose dark:prose-invert xs:prose-code:break-words',
    className
  );

  if (asHTML) {
    return <div className={rootClassName} dangerouslySetInnerHTML={{ __html: content }} />;
  }

  return (
    <div className={rootClassName}>
      <MDXRemote
        components={getComponents(withoutAnchorHeading, isReleaseNote, isPostgres, isTemplate)}
        source={content}
        options={{
          mdxOptions: {
            remarkPlugins: [
              // Adds support for GitHub Flavored Markdown
              remarkGfm,
              // Gives duplicate headings inside <Tabs> panels unique ids
              remarkUniqueTabHeadingIds,
            ],
            rehypePlugins: expandDetails
              ? [getCodeProps, rehypeTaskListLabels, openDetails]
              : [getCodeProps, rehypeTaskListLabels],
          },
          blockJS: false,
          blockDangerousJS: true,
        }}
      />
    </div>
  );
};
Content.propTypes = {
  className: PropTypes.string,
  content: PropTypes.oneOfType([PropTypes.string, PropTypes.object]).isRequired,
  asHTML: PropTypes.bool,
  withoutAnchorHeading: PropTypes.bool,
  isReleaseNote: PropTypes.bool,
  isPostgres: PropTypes.bool,
  isTemplate: PropTypes.bool,
  expandDetails: PropTypes.bool,
};

export default Content;
