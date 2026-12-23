import { Helmet } from 'react-helmet-async';

import { ContractsView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartContractsPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Overeenkomsten</title>
      </Helmet>

      <ContractsView />
    </>
  );
}
