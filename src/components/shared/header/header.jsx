import PropTypes from 'prop-types';

import DocsHeader from 'components/pages/doc/docs-header';
import Container from 'components/shared/container';
import Logo from 'components/shared/logo';

import DatabricksLogo from './databricks-logo';
import HeaderWrapper from './header-wrapper';
import MobileMenu from './mobile-menu';
import Navigation from './navigation';
import Sidebar from './sidebar';

const Header = ({
  className = null,
  theme = null,
  isSticky = false,
  isStickyOverlay = false,
  isDocPage = false,
  docPageType = null,
  docsNavigation = null,
  docsBasePath = null,
  customType = null,
  isClient = false,
  logoVariant = 'neon',
}) => (
  <>
    <HeaderWrapper
      className={className}
      isDocPage={isDocPage}
      isSticky={isSticky}
      isStickyOverlay={isStickyOverlay}
      theme={theme}
    >
      {isDocPage ? (
        <DocsHeader
          customType={customType}
          docPageType={docPageType}
          navigation={docsNavigation}
          basePath={docsBasePath}
        />
      ) : (
        <Container
          className="static! z-10 flex w-full items-center justify-between md:px-8 sm:px-5"
          size="1920"
        >
          <div className="flex items-center gap-x-[92px] xl:gap-x-10">
            {logoVariant === 'databricks' ? (
              <DatabricksLogo />
            ) : (
              <Logo width={102} height={28} priority isHeader />
            )}
            <Navigation />
          </div>
          <Sidebar isClient={isClient} />
        </Container>
      )}
    </HeaderWrapper>
    <MobileMenu
      isDocPage={isDocPage}
      docPageType={docPageType}
      docsNavigation={docsNavigation}
      docsBasePath={docsBasePath}
    />
  </>
);

Header.propTypes = {
  className: PropTypes.string,
  theme: PropTypes.oneOf(['light', 'dark']),
  isSticky: PropTypes.bool,
  isStickyOverlay: PropTypes.bool,
  isDocPage: PropTypes.bool,
  docPageType: PropTypes.string,
  docsNavigation: PropTypes.array,
  docsBasePath: PropTypes.string,
  customType: PropTypes.shape({
    title: PropTypes.string,
    link: PropTypes.string,
  }),
  isClient: PropTypes.bool,
  logoVariant: PropTypes.oneOf(['neon', 'databricks']),
};

export default Header;
