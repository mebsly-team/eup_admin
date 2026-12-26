import { useMemo, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Container from '@mui/material/Container';
import ListItemButton from '@mui/material/ListItemButton';
import LinearProgress from '@mui/material/LinearProgress';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import { useSettingsContext } from 'src/components/settings';

import { Summary } from './types';
import { useLoad } from './use-load';
import { fetchSummary } from './api';
import { KlantkaartContext } from './context';
import { DataState, EmptyState } from './components/states';
import { setKlantkaartEnabled } from './use-klantkaart-enabled';

// ----------------------------------------------------------------------

function ModuleNav({ summary }: { summary: Summary }) {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/$/, '');
  const { klantkaart } = paths.dashboard;

  const items = [
    { label: 'Overzicht', href: klantkaart.program, active: path === klantkaart.program },
    {
      label: 'Klantkaarten',
      href: klantkaart.cards,
      active: path === klantkaart.cards || path.startsWith(`${klantkaart.root}/klant/`),
      count: summary.counts.pending,
    },
    {
      label: 'Omzet en korting',
      href: klantkaart.turnover,
      active: path === klantkaart.turnover,
      count: summary.thresholds_reached,
    },
    {
      label: 'Verzendabonnementen',
      href: klantkaart.subscriptions,
      active: path === klantkaart.subscriptions,
    },
    {
      label: 'Overeenkomsten',
      href: klantkaart.contracts,
      active: path === klantkaart.contracts,
      count: summary.contracts_awaiting,
    },
    { label: 'Historie', href: klantkaart.audit, active: path === klantkaart.audit },
  ];

  return (
    <Box
      component="nav"
      aria-label="Partnerprogramma"
      sx={{
        display: 'flex',
        gap: 0.5,
        flexDirection: { xs: 'row', md: 'column' },
        overflowX: { xs: 'auto', md: 'visible' },
        position: { md: 'sticky' },
        top: { md: 160 },
      }}
    >
      {items.map((item) => (
        <ListItemButton
          key={item.href}
          component={RouterLink}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          sx={{
            flex: { xs: '0 0 auto', md: 'none' },
            minHeight: 44,
            px: 1.5,
            gap: 1,
            borderRadius: 1,
            typography: item.active ? 'subtitle2' : 'body2',
            color: item.active ? 'primary.main' : 'text.secondary',
            bgcolor: item.active ? 'action.selected' : 'transparent',
            whiteSpace: 'nowrap',
          }}
        >
          <Box component="span" sx={{ flexGrow: 1 }}>
            {item.label}
          </Box>
          {!!item.count && <Label color="warning">{item.count}</Label>}
        </ListItemButton>
      ))}
    </Box>
  );
}

// ----------------------------------------------------------------------

export default function KlantkaartLayout() {
  const settings = useSettingsContext();
  const { pathname } = useLocation();
  // The counts are loaded again on every screen change and after every action.
  const { data, error, loading, reload } = useLoad(pathname, fetchSummary);

  useEffect(() => {
    if (data !== undefined) setKlantkaartEnabled(!!data);
  }, [data]);

  const context = useMemo(
    () => (data ? { summary: data, reloadSummary: reload } : null),
    [data, reload]
  );

  // The customer screens use the full width; the menu belongs to the partner programme.
  const { root } = paths.dashboard.klantkaart;
  const path = pathname.replace(/\/$/, '');
  const isCustomerScreen =
    path === root || (path.startsWith(`${root}/klant/`) && !path.endsWith('/partnerprogramma'));

  const renderContent = () => {
    if (context && isCustomerScreen) {
      return (
        <KlantkaartContext.Provider value={context}>
          <Suspense fallback={<LinearProgress />}>
            <Outlet />
          </Suspense>
        </KlantkaartContext.Provider>
      );
    }

    if (context) {
      return (
        <KlantkaartContext.Provider value={context}>
          <Box
            sx={{
              display: 'grid',
              gap: 3,
              alignItems: 'start',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '200px minmax(0, 1fr)' },
            }}
          >
            <ModuleNav summary={context.summary} />
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)' }}>
              <Suspense fallback={<LinearProgress />}>
                <Outlet />
              </Suspense>
            </Box>
          </Box>
        </KlantkaartContext.Provider>
      );
    }

    return (
      <Card>
        {data === null && !error ? (
          <EmptyState title="Klantkaart is niet ingeschakeld" />
        ) : (
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        )}
      </Card>
    );
  };

  return <Container maxWidth={settings.themeStretch ? false : 'lg'}>{renderContent()}</Container>;
}
