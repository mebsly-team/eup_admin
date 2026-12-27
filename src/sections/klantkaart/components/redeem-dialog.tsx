import { useState } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Checkbox from '@mui/material/Checkbox';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';
import FormControlLabel from '@mui/material/FormControlLabel';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useSnackbar } from 'src/components/snackbar';

import { DataState } from './states';
import PaidLabel from './paid-label';
import { useLoad } from '../use-load';
import FormDialog from './form-dialog';
import { fetchCustomer, redeemDiscount } from '../api';
import { CustomerRef, CustomerTurnover } from '../types';
import { checkReason, ReasonField } from './reason-dialog';
import { euro, nlDate, percent, orderLabel } from '../constants';

// ----------------------------------------------------------------------

const TITLE = 'Korting toekennen';

const amountSx = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

type Props = {
  customer: CustomerRef;
  cycleId: number;
  onClose: VoidFunction;
  onDone: VoidFunction;
};

/** A dialog without a form: while loading, or when there is nothing to award. */
function NoticeDialog({ children, onClose }: { children: React.ReactNode; onClose: VoidFunction }) {
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <DialogTitle>{TITLE}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Sluiten
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function RedeemDialog({
  customer,
  turnover,
  cycleId,
  onClose,
  onDone,
}: Props & { turnover: CustomerTurnover }) {
  const { enqueueSnackbar } = useSnackbar();
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState('');

  const cycle = turnover.cycles.find((item) => item.id === cycleId);

  if (!cycle?.reached) {
    return (
      <NoticeDialog onClose={onClose}>
        <Alert severity="info">
          Deze ronde is al afgesloten of staat niet meer op de drempel. Vernieuw de pagina.
        </Alert>
      </NoticeDialog>
    );
  }

  const events = turnover.events.filter((event) => event.cycle.id === cycle.id);
  const invoices = events.filter((event) => event.order);
  // Part of the balance that has no invoice in this cycle.
  const carriedIn = events.find((event) => event.kind === 'carry_in');

  const handleSubmit = async () => {
    const detail = await redeemDiscount(customer.id, {
      cycle: cycle.id,
      reason: checkReason(reason),
      payments_checked: checked,
    });
    // The backend recounts before closing, so take the carried amount from its answer.
    const award = detail.turnover?.redemptions.find(
      (item) => item.year === cycle.year && item.cycle_number === cycle.number
    );
    enqueueSnackbar(
      `Ronde gesloten, ${euro(
        award?.carry_cents ?? cycle.carry_cents
      )} gaat mee naar de volgende ronde`
    );
    onDone();
  };

  const summary: { label: string; value: React.ReactNode; total?: boolean; bold?: boolean }[] = [
    { label: `Saldo ronde ${cycle.number}`, value: euro(cycle.balance_cents) },
    { label: 'Drempel, wordt afgesloten', value: euro(-cycle.threshold_cents) },
    {
      label: `Gaat mee naar ronde ${cycle.number + 1}`,
      value: euro(cycle.carry_cents),
      total: true,
    },
    {
      label: `Korting voor ronde ${cycle.number}`,
      value: `${percent(cycle.rate)} over ${euro(cycle.threshold_cents, true)}`,
    },
    {
      label: 'Creditfactuur voor de klant',
      value: (
        <>
          {euro(cycle.discount_cents)}
          <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
            exclusief btw
          </Typography>
        </>
      ),
      bold: true,
    },
  ];

  return (
    <FormDialog
      title={TITLE}
      confirmLabel="Ronde sluiten en toekennen"
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {(invalidField) => (
        <>
          <Typography variant="body2">
            <strong>{customer.name}</strong> heeft de drempel bereikt in ronde {cycle.number}
            {cycle.year === new Date().getFullYear() ? '' : ` van ${cycle.year}`}.
          </Typography>

          <Box sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral' }}>
            {summary.map(({ label, value, total, bold }) => (
              <Box
                key={label}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  py: 0.5,
                  typography: total || bold ? 'subtitle2' : 'body2',
                  ...(total && { mt: 0.5, pt: 1, borderTop: 1, borderColor: 'divider' }),
                }}
              >
                <span>{label}</span>
                <Box component="span" sx={{ ...amountSx, textAlign: 'right' }}>
                  {value}
                </Box>
              </Box>
            ))}
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Facturen in deze ronde
            </Typography>
            {carriedIn && (
              <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
                Uit de vorige ronde meegenomen: {euro(carriedIn.amount_cents)}
              </Typography>
            )}
            {invoices.length ? (
              <TableContainer sx={{ maxHeight: 240 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Datum</TableCell>
                      <TableCell>Factuur</TableCell>
                      <TableCell align="right">Bedrag</TableCell>
                      <TableCell>Betalen t/m</TableCell>
                      <TableCell>Betaald</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {invoices.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDate(event.date)}</TableCell>
                        <TableCell>
                          {event.order && (
                            <Link
                              component={RouterLink}
                              href={paths.dashboard.order.details(String(event.order.id))}
                              target="_blank"
                              rel="noopener"
                              color="inherit"
                              underline="always"
                            >
                              {orderLabel(event.order)}
                            </Link>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={amountSx}>
                          {euro(event.amount_cents)}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {nlDate(event.order?.pay_by)}
                        </TableCell>
                        <TableCell>
                          {event.order && <PaidLabel paid={event.order.is_paid} />}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Geen facturen in deze ronde.
              </Typography>
            )}
          </Box>

          <Alert severity="info">
            Deze stap legt de toekenning vast en sluit de ronde. De creditfactuur maakt u zelf in de
            boekhouding, binnen 30 dagen. Het sluiten van de ronde kan daarna niet worden
            teruggedraaid.
          </Alert>

          <FormControlLabel
            sx={{ ...(invalidField === 'payments_checked' && { color: 'error.main' }) }}
            control={
              <Checkbox
                required
                name="payments_checked"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
              />
            }
            label="Ik heb de betalingen gecontroleerd: alle facturen van deze ronde zijn op tijd betaald, of ik ken de korting bij uitzondering toch toe."
          />

          <ReasonField value={reason} onChange={setReason} invalid={invalidField === 'reason'} />
        </>
      )}
    </FormDialog>
  );
}

// ----------------------------------------------------------------------

/** For screens without the customer detail: loads the events of the cycle first. */
export function RedeemDialogLoader(props: Props) {
  const { customer, onClose } = props;
  const { data, error, loading, reload } = useLoad(`redeem-${customer.id}`, () =>
    fetchCustomer(customer.id)
  );

  if (data?.turnover && !error) return <RedeemDialog {...props} turnover={data.turnover} />;

  return (
    <NoticeDialog onClose={onClose}>
      <DataState data={data} error={error} loading={loading} onRetry={reload}>
        {() => <Alert severity="info">Deze klant heeft geen omzetgegevens.</Alert>}
      </DataState>
    </NoticeDialog>
  );
}
