import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

// ----------------------------------------------------------------------

type EmptyProps = {
  title: string;
  text?: string;
  action?: React.ReactNode;
};

export function EmptyState({ title, text, action }: EmptyProps) {
  return (
    <Box sx={{ py: 8, px: 3, textAlign: 'center' }}>
      <Typography variant="subtitle1">{title}</Typography>
      {text && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          {text}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

// ----------------------------------------------------------------------

export function ErrorState({ message, onRetry }: { message: string; onRetry: VoidFunction }) {
  return (
    <Alert
      severity="error"
      sx={{ m: 2 }}
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Opnieuw proberen
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

// ----------------------------------------------------------------------

type DataStateProps<T> = {
  data: T | undefined;
  error: string;
  loading: boolean;
  onRetry: VoidFunction;
  children: (data: T) => React.ReactNode;
};

/** Error with retry, skeleton on the first load, a progress bar on later loads. */
export function DataState<T>({ data, error, loading, onRetry, children }: DataStateProps<T>) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />;

  if (data === undefined) {
    return (
      <Box sx={{ p: 2 }} aria-busy="true" aria-label="Laden">
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} height={40} />
        ))}
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ height: 4 }}>{loading && <LinearProgress />}</Box>
      {children(data)}
    </>
  );
}
