import { Helmet } from 'react-helmet-async';

import { TurnoverView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartTurnoverPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaart omzet en korting</title>
      </Helmet>

      <TurnoverView />
    </>
  );
}
