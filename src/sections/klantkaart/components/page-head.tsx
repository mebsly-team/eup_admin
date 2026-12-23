import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

// ----------------------------------------------------------------------

type Props = {
  title: string;
  lead?: string;
  crumbs?: React.ReactNode;
  action?: React.ReactNode;
};

export default function PageHead({ title, lead, crumbs, action }: Props) {
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      useFlexGap
      alignItems="flex-end"
      justifyContent="space-between"
      spacing={2}
    >
      <Box sx={{ minWidth: 0 }}>
        {crumbs}
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        {lead && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, maxWidth: '72ch' }}>
            {lead}
          </Typography>
        )}
      </Box>
      {action && (
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
          {action}
        </Stack>
      )}
    </Stack>
  );
}
