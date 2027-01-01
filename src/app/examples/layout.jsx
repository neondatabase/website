import Layout from 'components/shared/layout';

// eslint-disable-next-line react/prop-types
const ExamplesLayout = ({ children }) => (
  <Layout className="bg-black-pure" isHeaderSticky>
    {children}
  </Layout>
);

export default ExamplesLayout;
