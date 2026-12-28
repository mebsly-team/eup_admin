import Typography from '@mui/material/Typography';

import { useSnackbar } from 'src/components/snackbar';

import Facts from './facts';
import FormDialog from './form-dialog';
import { CustomerRef } from '../types';
import { setCardStatus } from '../api';

// ----------------------------------------------------------------------

type Props = {
  customer: CustomerRef;
  onClose: VoidFunction;
  onDone: VoidFunction;
};

/** For the rare account without a card: one from before the cards came by themselves. */
export default function OpenCardDialog({ customer, onClose, onDone }: Props) {
  const { enqueueSnackbar } = useSnackbar();

  return (
    <FormDialog
      title="Kaart openen"
      confirmLabel="Kaart openen"
      onClose={onClose}
      onSubmit={async () => {
        await setCardStatus(customer.id, 'pending');
        enqueueSnackbar(`Kaart geopend voor ${customer.name}`);
        onDone();
      }}
    >
      {() => (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            De kaart is meteen actief. De omzet telt mee vanaf vandaag.
          </Typography>
          <Facts rows={[['Klant', customer.name]]} />
        </>
      )}
    </FormDialog>
  );
}
