import { Helmet } from 'react-helmet-async';

import { SubscriptionsView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartSubscriptionsPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Verzendabonnementen</title>
      </Helmet>

      <SubscriptionsView />
    </>
  );
}
