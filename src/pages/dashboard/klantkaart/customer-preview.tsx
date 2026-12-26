import { Helmet } from 'react-helmet-async';

import { CustomerPreviewView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartCustomerPreviewPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantweergave</title>
      </Helmet>

      <CustomerPreviewView />
    </>
  );
}
