import { Helmet } from 'react-helmet-async';

import { CustomerView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartCustomerProgramPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Partnerprogramma van klant</title>
      </Helmet>

      <CustomerView />
    </>
  );
}
