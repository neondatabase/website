import Link from 'components/shared/link';
import NumberedSteps from 'components/shared/numbered-steps';

const ELIGIBILITY = [
  {
    id: 'open-source',
    title: 'Open source',
    description: 'Your project is in a public repository under an OSI-approved license.',
  },
  {
    id: 'actively-maintained',
    title: 'Actively maintained',
    description: 'Recent releases, commits, or issue triage show you’re working on it.',
  },
  {
    id: 'github-sponsors',
    title: 'On GitHub Sponsors',
    description: (
      <>
        The organization or a maintainer has an active{' '}
        <Link
          className="decoration-dashed decoration-1 underline-offset-[6px]"
          to="https://github.com/sponsors"
          theme="white-underlined"
          isExternal
        >
          GitHub Sponsors
        </Link>{' '}
        profile, which is where the payment goes.
      </>
    ),
  },
];

const Requirements = () => (
  <NumberedSteps
    id="who-should-apply"
    className="requirements my-40 scroll-mt-20 py-0 xl:my-32 xl:py-0 lg:my-24 lg:scroll-mt-5 lg:py-0 md:my-20 md:py-0"
    title="Who should apply."
    highlightedTitle="Any open source project developers rely on, commercial ones included, if it has these three things."
    items={ELIGIBILITY}
  />
);

export default Requirements;
