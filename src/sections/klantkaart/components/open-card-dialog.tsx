import { useState } from 'react';

import List from '@mui/material/List';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import ListItemText from '@mui/material/ListItemText';
import ListItemButton from '@mui/material/ListItemButton';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useSnackbar } from 'src/components/snackbar';

import Facts from './facts';
import { useLoad } from '../use-load';
import { ErrorState } from './states';
import FormDialog from './form-dialog';
import SearchField from './search-field';
import { CustomerRef, CustomerMatch } from '../types';
import { setCardStatus, searchCustomers } from '../api';

// ----------------------------------------------------------------------

type Props = {
  /** Set on a customer page: no search, only the confirmation. */
  customer?: CustomerRef;
  onClose: VoidFunction;
  onDone: (customerId: number) => void;
};

export default function OpenCardDialog({ customer, onClose, onDone }: Props) {
  const { enqueueSnackbar } = useSnackbar();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CustomerMatch | null>(null);
  const target = customer ?? selected;

  const matches = useLoad(`customers-${search}`, () =>
    search.length < 2 ? Promise.resolve([]) : searchCustomers(search)
  );

  const handleSubmit = async () => {
    if (!target) return;
    await setCardStatus(target.id, 'pending');
    enqueueSnackbar(`Kaartaanvraag geopend voor ${target.name}`);
    onDone(target.id);
  };

  return (
    <FormDialog
      title="Kaart openen voor klant"
      confirmLabel="Kaart openen"
      confirmDisabled={!target}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {() => (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            U opent een aanvraag namens de klant. De kaart staat daarna op &quot;In afwachting&quot;
            tot u deze goedkeurt.
          </Typography>

          {customer ? (
            <Facts rows={[['Klant', customer.name]]} />
          ) : (
            <>
              <SearchField
                autoFocus
                value={search}
                onSearch={(value) => {
                  setSearch(value);
                  setSelected(null);
                }}
                placeholder="Zoek een zakelijke klant"
              />

              {matches.error && <ErrorState message={matches.error} onRetry={matches.reload} />}

              {search.length < 2 && <Typography variant="body2">Typ minstens 2 tekens.</Typography>}

              {search.length >= 2 && matches.loading && (
                <Typography variant="body2">Zoeken...</Typography>
              )}

              {search.length >= 2 && !matches.loading && !matches.error && (
                <>
                  {!matches.data?.length && (
                    <Typography variant="body2">Geen zakelijke klanten gevonden.</Typography>
                  )}
                  <List disablePadding sx={{ maxHeight: 320, overflow: 'auto' }}>
                    {matches.data?.map((match) =>
                      match.has_card ? (
                        <ListItemButton
                          key={match.id}
                          onClick={() => router.push(paths.dashboard.klantkaart.customerProgram(match.id))}
                        >
                          <ListItemText
                            primary={match.name}
                            secondary={`${match.email}. Heeft al een kaart.`}
                          />
                          <Button component="span" size="small" color="inherit">
                            Bekijken
                          </Button>
                        </ListItemButton>
                      ) : (
                        <ListItemButton
                          key={match.id}
                          selected={selected?.id === match.id}
                          aria-pressed={selected?.id === match.id}
                          onClick={() => setSelected(match)}
                        >
                          <ListItemText
                            primary={match.name}
                            secondary={[match.contact, match.email].filter(Boolean).join(', ')}
                          />
                        </ListItemButton>
                      )
                    )}
                  </List>
                </>
              )}
            </>
          )}
        </>
      )}
    </FormDialog>
  );
}
