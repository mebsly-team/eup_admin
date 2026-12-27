import { Navigate, useParams, useSearchParams } from 'react-router-dom';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

/** The former partner screen is a tab of the customer card; old links lead there. */
export default function KlantkaartCustomerProgramPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const tab = params.get('tab') || 'partner';

  return (
    <Navigate
      replace
      to={`${paths.dashboard.klantkaart.customer(id)}?tab=${encodeURIComponent(tab === 'overzicht' ? 'partner' : tab)}`}
    />
  );
}
