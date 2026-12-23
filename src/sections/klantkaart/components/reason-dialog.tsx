import { useState } from 'react';

import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';

import Facts from './facts';
import FormDialog from './form-dialog';
import { MIN_REASON_LENGTH } from '../constants';

// ----------------------------------------------------------------------

type Props = {
  title: string;
  confirmLabel: string;
  confirmColor?: 'primary' | 'error';
  notice?: { severity: 'info' | 'warning' | 'error'; text: string };
  summary: [string, React.ReactNode][];
  onClose: VoidFunction;
  onConfirm: (reason: string) => Promise<void>;
};

export default function ReasonDialog({ notice, summary, onConfirm, ...other }: Props) {
  const [reason, setReason] = useState('');

  const handleSubmit = async () => {
    const value = reason.trim();
    if (value.length < MIN_REASON_LENGTH) {
      // Same shape as a backend error, so it is shown and focused the same way.
      // eslint-disable-next-line @typescript-eslint/no-throw-literal
      throw { error: `Geef een reden van minstens ${MIN_REASON_LENGTH} tekens.`, field: 'reason' };
    }
    await onConfirm(value);
  };

  return (
    <FormDialog {...other} onSubmit={handleSubmit}>
      {(invalidField) => (
        <>
          <Facts rows={summary} />
          {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
          <TextField
            required
            multiline
            autoFocus
            minRows={3}
            name="reason"
            label="Reden"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={invalidField === 'reason'}
            helperText="De reden komt in de historie en is niet zichtbaar voor de klant."
          />
        </>
      )}
    </FormDialog>
  );
}
