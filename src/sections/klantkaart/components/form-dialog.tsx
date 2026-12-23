import { useRef, useState } from 'react';

import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import LoadingButton from '@mui/lab/LoadingButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Dialog, { DialogProps } from '@mui/material/Dialog';

import { errorField, errorMessage } from '../api';

// ----------------------------------------------------------------------

type Props = {
  title: string;
  confirmLabel: string;
  confirmColor?: 'primary' | 'error';
  confirmDisabled?: boolean;
  maxWidth?: DialogProps['maxWidth'];
  onClose: VoidFunction;
  /** Throw to keep the dialog open; `{ error, field }` is shown and focused. */
  onSubmit: () => Promise<void>;
  children: (invalidField: string | null) => React.ReactNode;
};

export default function FormDialog({
  title,
  confirmLabel,
  confirmColor = 'primary',
  confirmDisabled,
  maxWidth = 'sm',
  onClose,
  onSubmit,
  children,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalidField, setInvalidField] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInvalidField(null);

    try {
      await onSubmit();
      onClose();
    } catch (reason) {
      const field = errorField(reason);
      setError(errorMessage(reason));
      setInvalidField(field);
      setBusy(false);
      if (field) formRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
    }
  };

  return (
    <Dialog open fullWidth maxWidth={maxWidth} onClose={busy ? undefined : onClose}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} style={{ display: 'contents' }}>
        <DialogTitle>{title}</DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {children(invalidField)}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button variant="outlined" color="inherit" onClick={onClose} disabled={busy}>
            Annuleren
          </Button>
          <LoadingButton
            type="submit"
            variant="contained"
            color={confirmColor}
            loading={busy}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </LoadingButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}
