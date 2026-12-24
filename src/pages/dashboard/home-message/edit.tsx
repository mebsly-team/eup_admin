import { Helmet } from 'react-helmet-async';

import { useParams } from 'src/routes/hooks';

import { HomeMessageFormView } from 'src/sections/home-message/view';

// ----------------------------------------------------------------------

export default function HomeMessageEditPage() {
  const { id } = useParams();

  return (
    <>
      <Helmet>
        <title> Dashboard: Pop-up bewerken</title>
      </Helmet>

      <HomeMessageFormView id={`${id}`} />
    </>
  );
}
