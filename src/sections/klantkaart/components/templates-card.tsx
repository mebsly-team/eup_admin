import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TextField from '@mui/material/TextField';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { useSnackbar } from 'src/components/snackbar';
import { TableHeadCustom } from 'src/components/table';

import { useLoad } from '../use-load';
import FormDialog from './form-dialog';
import { TextDialog } from './contract-dialogs';
import { DataState, EmptyState } from './states';
import { Template, TemplateKind } from '../types';
import { createTemplate, fetchTemplates } from '../api';
import { nlDateTime, TEMPLATE_KIND } from '../constants';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'version', label: 'Versie', width: 160 },
  { id: 'title', label: 'Titel' },
  { id: 'created', label: 'Gemaakt' },
  { id: 'contracts', label: 'Overeenkomsten', align: 'right' },
  { id: 'actions', label: '', width: 90 },
];

const KINDS: TemplateKind[] = ['klantkaart', 'verzendabonnement'];

const KIND_TEXT: Record<
  TemplateKind,
  { saved: string; explanation: string; emptyTitle: string; emptyText: string }
> = {
  klantkaart: {
    saved: 'overeenkomst',
    explanation:
      'Een bestaande versie wordt nooit gewijzigd. Klanten die al akkoord hebben gegeven, houden hun versie tot ze akkoord geven op een nieuwe.',
    emptyTitle: 'Nog geen tekst van de overeenkomst',
    emptyText:
      'De eigenaar moet eerst de tekst van de overeenkomst toevoegen. Zonder tekst krijgt een aanvrager niets om akkoord op te geven.',
  },
  verzendabonnement: {
    saved: 'voorwaarden',
    explanation:
      'Een bestaande versie wordt nooit gewijzigd. Een klant gaat akkoord met de versie die geldt op het moment van betalen.',
    emptyTitle: 'Nog geen voorwaarden voor het verzendabonnement',
    emptyText: 'Zonder voorwaarden kan niemand een abonnement bestellen.',
  },
};

type DialogProps = {
  kind: TemplateKind;
  onClose: VoidFunction;
  onDone: VoidFunction;
};

function NewTemplateDialog({ kind, onClose, onDone }: DialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const handleSubmit = async () => {
    const template = await createTemplate({ kind, title, body });
    enqueueSnackbar(`Versie ${template.version} van de ${KIND_TEXT[kind].saved} opgeslagen`);
    onDone();
  };

  return (
    <FormDialog
      title="Nieuwe versie maken"
      confirmLabel="Versie opslaan"
      maxWidth="md"
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {(invalidField) => (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {KIND_TEXT[kind].explanation}
          </Typography>
          <TextField
            autoFocus
            name="title"
            label="Titel"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={invalidField === 'title'}
            inputProps={{ maxLength: 160 }}
          />
          <TextField
            multiline
            minRows={12}
            maxRows={20}
            name="body"
            label="Tekst"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            error={invalidField === 'body'}
          />
        </>
      )}
    </FormDialog>
  );
}

// ----------------------------------------------------------------------

type GroupProps = {
  kind: TemplateKind;
  templates: Template[];
  onCreate: VoidFunction;
  onView: (template: Template) => void;
};

/** The versions of one kind of text; every kind numbers its versions on its own. */
function TemplateGroup({ kind, templates, onCreate, onView }: GroupProps) {
  const current = Math.max(0, ...templates.map((template) => template.version));

  return (
    <Box component="section" sx={{ borderTop: 1, borderColor: 'divider' }}>
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={1}
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 3, py: 2 }}
      >
        <Typography variant="subtitle1" component="h3">
          {TEMPLATE_KIND[kind]}
        </Typography>
        <Button variant="contained" onClick={onCreate}>
          Nieuwe versie maken
        </Button>
      </Stack>

      {templates.length ? (
        <TableContainer sx={{ overflow: 'unset' }}>
          <Scrollbar>
            <Table sx={{ minWidth: 640 }}>
              <TableHeadCustom headLabel={HEAD} />
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id} hover>
                    <TableCell>
                      <Box component="span" sx={{ mr: 1 }}>
                        {template.version}
                      </Box>
                      {template.version === current && (
                        <Label color="primary">Huidige versie</Label>
                      )}
                    </TableCell>
                    <TableCell>{template.title}</TableCell>
                    <TableCell>
                      <div>{nlDateTime(template.created_at)}</div>
                      <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                        {template.created_by}
                      </Box>
                    </TableCell>
                    <TableCell align="right">{template.contracts}</TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() => onView(template)}
                      >
                        Tekst
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Scrollbar>
        </TableContainer>
      ) : (
        <EmptyState title={KIND_TEXT[kind].emptyTitle} text={KIND_TEXT[kind].emptyText} />
      )}
    </Box>
  );
}

// ----------------------------------------------------------------------

export default function TemplatesCard({ onChanged }: { onChanged: VoidFunction }) {
  const { data, error, loading, reload } = useLoad('templates', fetchTemplates);
  const [creating, setCreating] = useState<TemplateKind | null>(null);
  const [viewing, setViewing] = useState<Template | null>(null);

  return (
    <Card>
      <CardHeader title="Tekst van de overeenkomst" sx={{ pb: 2 }} />

      <DataState data={data} error={error} loading={loading} onRetry={reload}>
        {(templates) =>
          KINDS.map((kind) => (
            <TemplateGroup
              key={kind}
              kind={kind}
              templates={templates.filter((template) => template.kind === kind)}
              onCreate={() => setCreating(kind)}
              onView={setViewing}
            />
          ))
        }
      </DataState>

      {creating && (
        <NewTemplateDialog
          kind={creating}
          onClose={() => setCreating(null)}
          onDone={() => {
            reload();
            onChanged();
          }}
        />
      )}

      {viewing && (
        <TextDialog
          title={viewing.title}
          subtitle={`Versie ${viewing.version}`}
          body={viewing.body}
          onClose={() => setViewing(null)}
        />
      )}
    </Card>
  );
}
