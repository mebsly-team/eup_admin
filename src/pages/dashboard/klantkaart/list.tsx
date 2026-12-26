import { Helmet } from 'react-helmet-async';

import { CrmListView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartListPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaart</title>
      </Helmet>

      <CrmListView />
    </>
  );
}
