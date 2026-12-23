import { Helmet } from 'react-helmet-async';

import { OverviewView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartOverviewPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaart</title>
      </Helmet>

      <OverviewView />
    </>
  );
}
