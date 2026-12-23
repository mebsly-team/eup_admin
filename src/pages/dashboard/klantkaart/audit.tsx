import { Helmet } from 'react-helmet-async';

import { AuditView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartAuditPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaart historie</title>
      </Helmet>

      <AuditView />
    </>
  );
}
