import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import TableRow from '@mui/material/TableRow';
import Container from '@mui/material/Container';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';

import axiosInstance from 'src/utils/axios';

import { IMAGE_FOLDER_PATH } from 'src/config-global';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import { ConfirmDialog } from 'src/components/custom-dialog';
import { useSettingsContext } from 'src/components/settings';
import { LoadingScreen } from 'src/components/loading-screen';

import {
  campaignPeriod,
  CAMPAIGN_STATUS,
  campaignPeriodHint,
} from 'src/sections/campaign/campaign-utils';

import { IHomeMessage } from 'src/types/home-message';

import { KINDS, SHOPS, errorText, FREQUENCIES } from '../home-message-utils';

// ----------------------------------------------------------------------

export default function HomeMessageListView() {
  const router = useRouter();
  const settings = useSettingsContext();
  const { enqueueSnackbar } = useSnackbar();

  const [rows, setRows] = useState<IHomeMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [toDelete, setToDelete] = useState<IHomeMessage | null>(null);

  const load = async () => {
    try {
      const { data } = await axiosInstance.get('/home-messages/');
      setRows(data);
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (row: IHomeMessage, isActive: boolean) => {
    setRows((prev) => prev && prev.map((r) => (r.id === row.id ? { ...r, is_active: isActive } : r)));
    try {
      await axiosInstance.patch(`/home-messages/${row.id}/`, { is_active: isActive });
      enqueueSnackbar(`${row.title} staat ${isActive ? 'aan' : 'uit'}`);
    } catch (error) {
      console.error(error);
      enqueueSnackbar(errorText(error, 'Opslaan is niet gelukt'), { variant: 'error' });
    }
    load();
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await axiosInstance.delete(`/home-messages/${toDelete.id}/`);
      enqueueSnackbar('Pop-up verwijderd');
    } catch (error) {
      console.error(error);
      enqueueSnackbar(errorText(error, 'Verwijderen is niet gelukt'), { variant: 'error' });
    }
    setToDelete(null);
    load();
  };

  const newButton = (
    <Button
      component={RouterLink}
      href={paths.dashboard.homeMessage.new}
      variant="contained"
      startIcon={<Iconify icon="mingcute:add-line" />}
    >
      Nieuwe pop-up
    </Button>
  );

  const renderRow = (row: IHomeMessage) => {
    const status = CAMPAIGN_STATUS[row.status];
    return (
      <TableRow key={row.id} hover>
        <TableCell sx={{ maxWidth: { xs: '60vw', md: 380 } }}>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 56,
                height: 56,
                flexShrink: 0,
                borderRadius: 1,
                display: 'flex',
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.secondary',
                bgcolor: 'background.neutral',
              }}
            >
              {row.image ? (
                <Box
                  component="img"
                  alt=""
                  loading="lazy"
                  src={`${IMAGE_FOLDER_PATH}${row.image}`}
                  sx={{ width: 1, height: 1, objectFit: 'contain' }}
                />
              ) : (
                <Iconify icon={KINDS[row.kind].icon} width={24} />
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Link
                component={RouterLink}
                href={paths.dashboard.homeMessage.edit(String(row.id))}
                variant="subtitle2"
                color="inherit"
                noWrap
                title={row.title}
                sx={{ display: 'block' }}
              >
                {row.title}
              </Link>
              <Typography variant="caption" noWrap sx={{ color: 'text.secondary', display: 'block' }}>
                {KINDS[row.kind].label}
                {row.highlight && `: ${row.highlight}`}
              </Typography>
            </Box>
          </Stack>
        </TableCell>
        <TableCell>
          <Label variant="soft" color={status.color}>
            {status.label}
          </Label>
        </TableCell>
        <TableCell sx={{ whiteSpace: 'nowrap', display: { xs: 'none', md: 'table-cell' } }}>
          <Typography variant="body2">{campaignPeriod(row)}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {campaignPeriodHint(row)}
          </Typography>
        </TableCell>
        <TableCell sx={{ whiteSpace: 'nowrap', display: { xs: 'none', md: 'table-cell' } }}>
          <Typography variant="body2">{SHOPS[row.shop]}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {FREQUENCIES[row.frequency]}
          </Typography>
        </TableCell>
        <TableCell>
          <Switch
            checked={row.is_active}
            onChange={(event) => handleToggle(row, event.target.checked)}
            inputProps={{ 'aria-label': `${row.title} aan of uit zetten` }}
          />
        </TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          <Tooltip title="Dupliceren">
            <IconButton
              aria-label={`${row.title} dupliceren`}
              onClick={() => router.push(`${paths.dashboard.homeMessage.new}?from=${row.id}`)}
            >
              <Iconify icon="solar:copy-bold" sx={{ pointerEvents: 'none' }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Verwijderen">
            <IconButton aria-label={`${row.title} verwijderen`} onClick={() => setToDelete(row)}>
              <Iconify icon="solar:trash-bin-trash-bold" sx={{ pointerEvents: 'none' }} />
            </IconButton>
          </Tooltip>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <Container maxWidth={settings.themeStretch ? false : 'lg'}>
      <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" spacing={2} sx={{ mb: 4 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography variant="h4">Pop-ups</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Reclame, mededelingen en waarschuwingen op de homepage van de webshops
          </Typography>
        </Box>
        {newButton}
      </Stack>

      {!rows && !failed && <LoadingScreen />}

      {(failed || rows?.length === 0) && (
        <Card sx={{ p: 6, textAlign: 'center' }}>
          <Typography variant="h6">
            {failed ? 'De pop-ups konden niet worden geladen' : 'Nog geen pop-ups'}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 3 }}>
            {failed
              ? 'Probeer het opnieuw.'
              : 'Maak er een voor een aanbieding, gewijzigde openingstijden of een vertraging.'}
          </Typography>
          {failed ? (
            <Button variant="outlined" onClick={load}>
              Opnieuw proberen
            </Button>
          ) : (
            newButton
          )}
        </Card>
      )}

      {!failed && !!rows?.length && (
        <Card>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Pop-up</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Periode</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Webshop</TableCell>
                  <TableCell>Aan</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>{rows.map(renderRow)}</TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Pop-up verwijderen"
        content={
          <>
            Weet u zeker dat u deze pop-up wilt verwijderen? Dit kan niet ongedaan worden gemaakt.
            <Typography variant="subtitle2" sx={{ mt: 1 }}>
              {toDelete?.title}
            </Typography>
          </>
        }
        action={
          <Button variant="contained" color="error" onClick={handleDelete}>
            Verwijderen
          </Button>
        }
      />
    </Container>
  );
}
