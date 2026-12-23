import { Helmet } from 'react-helmet-async';

import { CustomerView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartCustomerPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaart van klant</title>
      </Helmet>

      <CustomerView />
    </>
  );
}
