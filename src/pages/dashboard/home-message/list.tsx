import { Helmet } from 'react-helmet-async';

import { HomeMessageListView } from 'src/sections/home-message/view';

// ----------------------------------------------------------------------

export default function HomeMessageListPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Pop-ups</title>
      </Helmet>

      <HomeMessageListView />
    </>
  );
}
