import { Helmet } from 'react-helmet-async';

import { CardsView } from 'src/sections/klantkaart/view';

// ----------------------------------------------------------------------

export default function KlantkaartCardsPage() {
  return (
    <>
      <Helmet>
        <title> Dashboard: Klantkaarten</title>
      </Helmet>

      <CardsView />
    </>
  );
}
