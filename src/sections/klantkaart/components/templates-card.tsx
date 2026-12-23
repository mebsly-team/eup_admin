import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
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

import { Template } from '../types';
import { useLoad } from '../use-load';
import FormDialog from './form-dialog';
import { nlDateTime } from '../constants';
import { TextDialog } from './contract-dialogs';
import { DataState, EmptyState } from './states';
import { createTemplate, fetchTemplates } from '../api';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'version', label: 'Versie', width: 160 },
  { id: 'title', label: 'Titel' },
  { id: 'created', label: 'Gemaakt' },
  { id: 'contracts', label: 'Overeenkomsten', align: 'right' },
  { id: 'actions', label: '', width: 90 },
];

function NewTemplateDialog({ onClose, onDone }: { onClose: VoidFunction; onDone: VoidFunction }) {
  const { enqueueSnackbar } = useSnackbar();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const handleSubmit = async () => {
    const template = await createTemplate({ title, body });
    enqueueSnackbar(`Versie ${template.version} van de overeenkomst opgeslagen`);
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
            Een bestaande versie wordt nooit gewijzigd. Klanten die al akkoord hebben gegeven,
            houden hun versie tot ze akkoord geven op een nieuwe.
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

export default function TemplatesCard({ onChanged }: { onChanged: VoidFunction }) {
  const { data, error, loading, reload } = useLoad('templates', fetchTemplates);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<Template | null>(null);

  const current = data?.length ? Math.max(...data.map((template) => template.version)) : 0;

  return (
    <Card>
      <CardHeader
        title="Tekst van de overeenkomst"
        action={
          <Button variant="contained" onClick={() => setCreating(true)}>
            Nieuwe versie maken
          </Button>
        }
        sx={{ pb: 2, flexWrap: 'wrap', gap: 1 }}
      />

      <DataState data={data} error={error} loading={loading} onRetry={reload}>
        {(templates) =>
          templates.length ? (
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
                            onClick={() => setViewing(template)}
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
            <EmptyState
              title="Nog geen tekst van de overeenkomst"
              text="De eigenaar moet eerst de tekst van de overeenkomst toevoegen. Zonder tekst krijgt een aanvrager niets om akkoord op te geven."
            />
          )
        }
      </DataState>

      {creating && (
        <NewTemplateDialog
          onClose={() => setCreating(false)}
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
