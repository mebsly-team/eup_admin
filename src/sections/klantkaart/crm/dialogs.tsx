import { useState } from 'react';

import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useSnackbar } from 'src/components/snackbar';

import { CrmDetail } from '../types';
import FormDialog from '../components/form-dialog';
import { addNote, saveFollowUp, updateCrmCustomer } from '../api';
import { SEGMENT, LANGUAGES, NOTE_KIND, CONTACT_VIA } from './format';

// ----------------------------------------------------------------------

type DialogProps = { data: CrmDetail; onClose: VoidFunction; onDone: VoidFunction };

export type EditPart = 'profile' | 'contact' | 'details';

const TITLES: Record<EditPart, string> = {
  profile: 'Klantprofiel bewerken',
  contact: 'Contact en levering bewerken',
  details: 'Klantgegevens bewerken',
};

const PARTS: Record<EditPart, string[]> = {
  profile: ['branch', 'segment', 'account_manager', 'invoice_language'],
  contact: ['contact_person_name', 'mobile_number', 'phone_number', 'delivery_instruction'],
  details: [
    'business_name',
    'branch',
    'website',
    'kvk',
    'vat',
    'contact_person_name',
    'mobile_number',
    'phone_number',
    'invoice_language',
    'inform_via',
  ],
};

const LABELS: Record<string, string> = {
  business_name: 'Bedrijfsnaam',
  website: 'Eigen website',
  kvk: 'KvK',
  vat: 'Btw-nummer',
  contact_person_name: 'Contactpersoon',
  mobile_number: 'Mobiel',
  phone_number: 'Telefoon',
};

export function EditDialog({ data, part, onClose, onDone }: DialogProps & { part: EditPart }) {
  const { enqueueSnackbar } = useSnackbar();
  const { customer } = data;
  const [initial] = useState<Record<string, string>>({
    business_name: customer.business_name,
    branch: customer.branch,
    website: customer.website,
    kvk: customer.kvk,
    vat: customer.vat,
    contact_person_name: customer.contact_person_name || customer.contact,
    mobile_number: customer.mobile,
    phone_number: customer.phone,
    invoice_language: customer.language.toUpperCase(),
    inform_via: customer.contact_via,
    segment: customer.crm_segment,
    account_manager: String(customer.account_manager ?? ''),
    delivery_instruction: customer.delivery_instruction,
  });
  const [values, setValues] = useState(initial);
  const set = (field: string, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  // Only what was changed here is sent, so nothing else is overwritten.
  const changed = Object.fromEntries(
    PARTS[part].filter((field) => values[field] !== initial[field]).map((f) => [f, values[f]])
  );

  const choice = (field: string, label: string, options: [string, string][], error: boolean) => {
    const known = options.some(([key]) => key === values[field]);
    return (
      <TextField
        key={field}
        select
        fullWidth
        name={field}
        label={label}
        value={values[field]}
        error={error}
        onChange={(event) => set(field, event.target.value)}
      >
        <MenuItem value="">Niet ingevuld</MenuItem>
        {!known && values[field] && <MenuItem value={values[field]}>{values[field]}</MenuItem>}
        {options.map(([key, text]) => (
          <MenuItem key={key} value={key}>
            {text}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  const renderField = (field: string, invalid: string | null) => {
    const error = invalid === field;
    switch (field) {
      case 'branch':
        return (
          <Autocomplete
            key={field}
            freeSolo
            options={data.branches}
            inputValue={values.branch}
            onInputChange={(_, value) => set('branch', value)}
            renderInput={(params) => (
              <TextField {...params} name="branch" label="Branche" error={error} />
            )}
          />
        );
      case 'segment':
        return choice(field, 'Klantsegment', Object.entries(SEGMENT), error);
      case 'account_manager':
        return choice(
          field,
          'Accountmanager',
          data.staff.map((person) => [String(person.id), person.name]),
          error
        );
      case 'invoice_language':
        return choice(field, 'Taal', Object.entries(LANGUAGES), error);
      case 'inform_via':
        return choice(field, 'Contactvoorkeur', CONTACT_VIA.map((via) => [via, via]), error);
      case 'delivery_instruction':
        return (
          <TextField
            key={field}
            fullWidth
            multiline
            minRows={2}
            name={field}
            label="Bezorginstructie"
            placeholder="Bijvoorbeeld: vóór 12.00 uur"
            value={values[field]}
            error={error}
            onChange={(event) => set(field, event.target.value)}
            inputProps={{ maxLength: 300 }}
          />
        );
      default:
        return (
          <TextField
            key={field}
            fullWidth
            name={field}
            label={LABELS[field]}
            value={values[field]}
            error={error}
            onChange={(event) => set(field, event.target.value)}
          />
        );
    }
  };

  return (
    <FormDialog
      title={TITLES[part]}
      confirmLabel="Opslaan"
      confirmDisabled={!Object.keys(changed).length}
      onClose={onClose}
      onSubmit={async () => {
        await updateCrmCustomer(customer.id, changed);
        enqueueSnackbar('Klantgegevens opgeslagen');
        onDone();
      }}
    >
      {(invalid) => (
        <>
          {PARTS[part].map((field) => renderField(field, invalid))}
          {part !== 'profile' && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              E-mailadres, adressen en betaalafspraken wijzigt u in het{' '}
              <Link
                component={RouterLink}
                href={paths.dashboard.user.edit(String(customer.id))}
                underline="always"
              >
                volledige klantformulier
              </Link>
              .
            </Typography>
          )}
        </>
      )}
    </FormDialog>
  );
}

// ----------------------------------------------------------------------

export function NoteDialog({ data, onClose, onDone }: DialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [kind, setKind] = useState('note');
  const [day, setDay] = useState(data.today);
  const [text, setText] = useState('');

  return (
    <FormDialog
      title="Bezoek of notitie toevoegen"
      confirmLabel="Opslaan"
      confirmDisabled={!text.trim() || !day}
      onClose={onClose}
      onSubmit={async () => {
        await addNote(data.customer.id, text, { kind, happened_on: day });
        enqueueSnackbar('Notitie opgeslagen');
        onDone();
      }}
    >
      {(invalid) => (
        <>
          <TextField
            select
            name="kind"
            label="Soort"
            value={kind}
            error={invalid === 'kind'}
            onChange={(event) => setKind(event.target.value)}
          >
            {Object.entries(NOTE_KIND).map(([key, label]) => (
              <MenuItem key={key} value={key}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            type="date"
            name="happened_on"
            label="Datum"
            value={day}
            error={invalid === 'happened_on'}
            onChange={(event) => setDay(event.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: data.today }}
          />
          <TextField
            autoFocus
            multiline
            minRows={4}
            name="text"
            label="Notitie"
            value={text}
            error={invalid === 'text'}
            onChange={(event) => setText(event.target.value)}
            inputProps={{ maxLength: 4000 }}
            helperText="Alleen zichtbaar voor beheer, nooit voor de klant."
          />
        </>
      )}
    </FormDialog>
  );
}

// ----------------------------------------------------------------------

function tomorrow(today: string) {
  const day = new Date(`${today}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

export function FollowUpDialog({ data, onClose, onDone }: DialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const current = data.follow_up;
  const [title, setTitle] = useState(current?.title ?? '');
  const [day, setDay] = useState(current?.due_on ?? tomorrow(data.today));
  const [assignee, setAssignee] = useState(
    String((current ? current.assignee : data.customer.account_manager) ?? '')
  );
  // A colleague who left is not in the list any more.
  const known = data.staff.some((person) => String(person.id) === assignee);

  return (
    <FormDialog
      title={current ? 'Volgende actie aanpassen' : 'Volgende actie plannen'}
      confirmLabel="Opslaan"
      confirmDisabled={!title.trim() || !day}
      onClose={onClose}
      onSubmit={async () => {
        await saveFollowUp(data.customer.id, {
          title,
          due_on: day,
          assignee: known ? Number(assignee) : null,
        });
        enqueueSnackbar('Volgende actie opgeslagen');
        onDone();
      }}
    >
      {(invalid) => (
        <>
          <TextField
            autoFocus
            name="title"
            label="Wat moet er gebeuren?"
            placeholder="Bijvoorbeeld: bel over de volgende bestelling"
            value={title}
            error={invalid === 'title'}
            onChange={(event) => setTitle(event.target.value)}
            inputProps={{ maxLength: 160 }}
          />
          <TextField
            type="date"
            name="due_on"
            label="Datum"
            value={day}
            error={invalid === 'due_on'}
            onChange={(event) => setDay(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            select
            name="assignee"
            label="Medewerker"
            value={known ? assignee : ''}
            error={invalid === 'assignee'}
            onChange={(event) => setAssignee(event.target.value)}
          >
            <MenuItem value="">Niemand</MenuItem>
            {data.staff.map((person) => (
              <MenuItem key={person.id} value={String(person.id)}>
                {person.name}
              </MenuItem>
            ))}
          </TextField>
        </>
      )}
    </FormDialog>
  );
}
