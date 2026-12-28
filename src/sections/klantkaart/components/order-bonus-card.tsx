import { useState } from 'react';

import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';

import { useSnackbar } from 'src/components/snackbar';

import { euro } from '../constants';
import { useLoad } from '../use-load';
import { errorMessage, setOrderBonus, fetchOrderBonus } from '../api';

// ----------------------------------------------------------------------

type Props = {
  orderId: string | number;
  /** Anything of the order that changes what can be used: total, status, paid. */
  watch?: string;
  /** The order changed: its history got a line, it may have become paid. */
  onChanged?: VoidFunction;
};

/** On the order page: the customer's bonus balance of the klantkaart, used on
 *  this order or not. Shows nothing when there is nothing to use or to undo. */
export default function OrderBonusCard({ orderId, watch = '', onChanged }: Props) {
  const { enqueueSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const { data, reload } = useLoad(`order-bonus-${orderId}-${watch}`, () =>
    fetchOrderBonus(orderId)
  );

  if (!data || (!data.can_use && !data.can_release)) return null;

  const change = async (use: boolean) => {
    setBusy(true);
    try {
      await setOrderBonus(orderId, use);
      enqueueSnackbar(use ? 'Bonustegoed gebruikt op deze bestelling' : 'Bonustegoed teruggezet');
      reload();
      onChanged?.();
    } catch (reason) {
      enqueueSnackbar(errorMessage(reason), { variant: 'error' });
    }
    setBusy(false);
  };

  const row = (label: string, value: string, strong?: boolean) => (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography
        variant={strong ? 'subtitle2' : 'body2'}
        sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Typography>
    </Stack>
  );

  return (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>
        Bonustegoed
      </Typography>
      <Stack spacing={1}>
        {data.can_release ? (
          <>
            {row('Totaal van de bestelling', euro(data.total_cents))}
            {row('Betaald met bonustegoed', `- ${euro(data.used_cents)}`)}
            {row('Nog te betalen', euro(data.payable_cents), true)}
          </>
        ) : (
          row('Tegoed van de klant', euro(data.balance_cents), true)
        )}
      </Stack>
      <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'text.secondary' }}>
        {data.can_release
          ? 'Staat zo op de factuur. Terugzetten geeft het tegoed terug aan de klant.'
          : 'Gebruiken verlaagt wat de klant voor deze bestelling betaalt; het totaal van de bestelling blijft gelijk.'}
      </Typography>
      <LoadingButton
        size="small"
        variant={data.can_release ? 'outlined' : 'contained'}
        color="inherit"
        loading={busy}
        onClick={() => change(!data.can_release)}
        sx={{ mt: 1.5 }}
      >
        {data.can_release ? 'Tegoed terugzetten' : 'Bonustegoed gebruiken'}
      </LoadingButton>
    </Card>
  );
}
