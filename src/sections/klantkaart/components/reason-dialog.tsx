import { useState } from 'react';

import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';

import Facts from './facts';
import FormDialog from './form-dialog';
import { MIN_REASON_LENGTH } from '../constants';

// ----------------------------------------------------------------------

/** Returns the trimmed reason. A short one throws the same shape as a backend error. */
export function checkReason(reason: string) {
  const value = reason.trim();
  if (value.length < MIN_REASON_LENGTH) {
    // eslint-disable-next-line @typescript-eslint/no-throw-literal
    throw { error: `Geef een reden van minstens ${MIN_REASON_LENGTH} tekens.`, field: 'reason' };
  }
  return value;
}

type FieldProps = {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  autoFocus?: boolean;
};

export function ReasonField({ value, onChange, invalid, autoFocus }: FieldProps) {
  return (
    <TextField
      required
      multiline
      autoFocus={autoFocus}
      minRows={3}
      name="reason"
      label="Reden"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      error={invalid}
      helperText="De reden komt in de historie en is niet zichtbaar voor de klant."
    />
  );
}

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
    await onConfirm(checkReason(reason));
  };

  return (
    <FormDialog {...other} onSubmit={handleSubmit}>
      {(invalidField) => (
        <>
          <Facts rows={summary} />
          {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
          <ReasonField
            autoFocus
            value={reason}
            onChange={setReason}
            invalid={invalidField === 'reason'}
          />
        </>
      )}
    </FormDialog>
  );
}
