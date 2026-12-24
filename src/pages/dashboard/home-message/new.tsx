import { Helmet } from 'react-helmet-async';

import { HomeMessageFormView } from 'src/sections/home-message/view';

// ----------------------------------------------------------------------

export default function HomeMessageCreatePage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Nieuwe pop-up</title>
      </Helmet>

      <HomeMessageFormView />
    </>
  );
}
