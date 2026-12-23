import { useState } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import GlobalStyles from '@mui/material/GlobalStyles';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

import { useSnackbar } from 'src/components/snackbar';

import Facts from './facts';
import { DataState } from './states';
import { useLoad } from '../use-load';
import FormDialog from './form-dialog';
import ReasonDialog from './reason-dialog';
import { Contract, CustomerRef } from '../types';
import { nlDate, nlDateTime, METHOD_LABEL } from '../constants';
import { signPhysical, fetchContract, sendNewVersion } from '../api';

// ----------------------------------------------------------------------

type Props = {
  contract: Contract;
  customer: CustomerRef;
  onClose: VoidFunction;
};

type ActionProps = Props & { onDone: VoidFunction };

const EVIDENCE_LABELS: Record<string, string> = {
  email: 'E-mailadres',
  ip: 'IP-adres',
  user_agent: 'Browser',
  signed_at: 'Tijdstip',
  signed_on: 'Akkoord op',
  recorded_by: 'Vastgelegd door',
  recorded_at: 'Vastgelegd op',
  filed_at: 'Papieren exemplaar',
};

function evidenceValue(key: string, value: string) {
  if (key === 'signed_on') return nlDate(value);
  if (key === 'signed_at' || key === 'recorded_at') return nlDateTime(value);
  return value;
}

export function EvidenceDialog({ contract, customer, onClose }: Props) {
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <DialogTitle>Bewijs van akkoord</DialogTitle>
      <DialogContent>
        <Facts
          rows={[
            ['Overeenkomst', `${contract.title}, versie ${contract.version} (nr. ${contract.id})`],
            ['Klant', customer.name],
            ['Akkoord door', contract.signer_name],
            // Online acceptance records how it was given; paper only has the method.
            ['Wijze', contract.evidence.how || (contract.method && METHOD_LABEL[contract.method])],
            ...Object.entries(contract.evidence)
              .filter(([key]) => key !== 'document_hash' && key !== 'how')
              .map(([key, value]): [string, string] => [
                EVIDENCE_LABELS[key] ?? key,
                evidenceValue(key, value),
              ]),
            ['Controlegetal document', contract.document_hash],
          ]}
        />
        <Alert severity="info" sx={{ mt: 2 }}>
          Dit document is vergrendeld. De inhoud kan niet meer worden aangepast, alleen vervangen
          door een nieuwe versie.
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Sluiten
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ----------------------------------------------------------------------

export function SignPhysicalDialog({ contract, customer, onClose, onDone }: ActionProps) {
  const { enqueueSnackbar } = useSnackbar();
  const today = format(new Date(), 'yyyy-MM-dd');
  const [name, setName] = useState('');
  const [signedOn, setSignedOn] = useState(today);
  const [filedAt, setFiledAt] = useState('');

  const handleSubmit = async () => {
    await signPhysical(contract.id, { signer_name: name, signed_on: signedOn, filed_at: filedAt });
    enqueueSnackbar('Akkoord vastgelegd, overeenkomst vergrendeld');
    onDone();
  };

  return (
    <FormDialog
      title="Akkoord op papier vastleggen"
      confirmLabel="Vastleggen"
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {(invalidField) => (
        <>
          <Typography variant="body2">
            Leg vast dat {contract.title} versie {contract.version} van{' '}
            <strong>{customer.name}</strong> op papier akkoord is gegeven. Daarna is de overeenkomst
            vergrendeld.
          </Typography>
          <TextField
            autoFocus
            name="signer_name"
            label="Naam van wie akkoord gaf"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={invalidField === 'signer_name'}
          />
          <TextField
            type="date"
            name="signed_on"
            label="Datum van akkoord"
            value={signedOn}
            onChange={(event) => setSignedOn(event.target.value)}
            error={invalidField === 'signed_on'}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: today }}
          />
          <TextField
            name="filed_at"
            label="Waar ligt het papieren exemplaar"
            helperText="Niet verplicht"
            value={filedAt}
            onChange={(event) => setFiledAt(event.target.value)}
            inputProps={{ maxLength: 200 }}
          />
        </>
      )}
    </FormDialog>
  );
}

// ----------------------------------------------------------------------

export function NewVersionDialog({ contract, customer, onClose, onDone }: ActionProps) {
  const { enqueueSnackbar } = useSnackbar();

  const handleConfirm = async (reason: string) => {
    await sendNewVersion(contract.id, reason);
    enqueueSnackbar('Nieuwe versie wacht op akkoord');
    onDone();
  };

  return (
    <ReasonDialog
      title="Nieuwe versie versturen"
      confirmLabel="Nieuwe versie versturen"
      summary={[
        ['Klant', customer.name],
        ['Overeenkomst met akkoord', `${contract.title}, versie ${contract.version}`],
      ]}
      notice={{
        severity: 'info',
        text: `De klant krijgt de nieuwe versie ter akkoord. Tot daarop akkoord is gegeven, blijft versie ${contract.version} geldig.`,
      }}
      onClose={onClose}
      onConfirm={handleConfirm}
    />
  );
}

// ----------------------------------------------------------------------

// Only this copy of the text reaches the printer; on screen it stays hidden.
const printStyles = (
  <GlobalStyles
    styles={{
      '.klantkaart-print': { display: 'none' },
      '@media print': {
        'html, body': { height: 'auto !important', overflow: 'visible !important' },
        'body > *:not(.klantkaart-print)': { display: 'none !important' },
        '.klantkaart-print': { display: 'block', color: '#000', background: '#fff' },
      },
    }}
  />
);

type TextProps = {
  title: string;
  subtitle: string;
  body: string;
};

function AgreementText({ title, subtitle, body }: TextProps) {
  return (
    <>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        {subtitle}
      </Typography>
      <Box sx={{ typography: 'body2', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {body}
      </Box>
    </>
  );
}

export function TextDialog({ onClose, ...text }: TextProps & { onClose: VoidFunction }) {
  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogContent sx={{ pt: 3 }}>
        <AgreementText {...text} />
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Sluiten
        </Button>
        <Button variant="contained" onClick={() => window.print()}>
          Afdrukken
        </Button>
      </DialogActions>

      {printStyles}
      {createPortal(
        <div className="klantkaart-print">
          <AgreementText {...text} />
        </div>,
        document.body
      )}
    </Dialog>
  );
}

export function ContractTextDialog({ contract, customer, onClose }: Props) {
  const { data, error, loading, reload } = useLoad(`contract-${contract.id}`, () =>
    fetchContract(contract.id)
  );

  if (data) {
    return (
      <TextDialog
        title={data.title}
        subtitle={`Versie ${data.version}, ${customer.name}${
          data.signed_at ? `, akkoord door ${data.signer_name}` : ''
        }`}
        body={data.body ?? ''}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogContent>
        <DataState data={data} error={error} loading={loading} onRetry={reload}>
          {() => null}
        </DataState>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Sluiten
        </Button>
      </DialogActions>
    </Dialog>
  );
}
