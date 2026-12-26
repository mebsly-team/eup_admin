import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { Pill } from '../crm/ui';
import { Crumbs } from '../crm/header';
import { CrmTheme } from '../crm/theme';
import { useKlantkaart } from '../context';
import CustomerFilter from '../crm/customer-filter';

// ----------------------------------------------------------------------

export default function CrmListView() {
  const { summary } = useKlantkaart();
  const waiting = summary.queue.length;

  return (
    <CrmTheme>
      <Crumbs />
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={2}
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 2.5 }}
      >
        <Typography component="h1" sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 700 }}>
          Klantkaart
        </Typography>
        <Button
          component={RouterLink}
          href={paths.dashboard.klantkaart.program}
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 40, bgcolor: 'background.paper' }}
          endIcon={waiting ? <Pill color="yellow">{waiting}</Pill> : undefined}
        >
          Partnerprogramma
        </Button>
      </Stack>
      <CustomerFilter />
    </CrmTheme>
  );
}
