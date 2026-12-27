import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';

import { paths } from 'src/routes/paths';

import { Panel } from '../crm/ui';
import TabBar from '../crm/tab-bar';
import { Open } from '../crm/panels';
import { useLoad } from '../use-load';
import { CrmTheme } from '../crm/theme';
import { fetchCrmCustomer } from '../api';
import { DataState } from '../components/states';
import CustomerFilter from '../crm/customer-filter';
import CustomerHeader, { Crumbs } from '../crm/header';
import { EditDialog, NoteDialog, FollowUpDialog } from '../crm/dialogs';
import {
  TABS,
  TabKey,
  SalesTab,
  OrdersTab,
  DetailsTab,
  HistoryTab,
  ContactsTab,
  InvoicesTab,
  OverviewTab,
} from '../crm/tabs';

// ----------------------------------------------------------------------

// Tabs of the partner programme that used to live at this address.
const PROGRAM_TABS = ['omzet', 'overeenkomsten', 'notities', 'historie'];

const CONTENT = {
  overzicht: OverviewTab,
  bestellingen: OrdersTab,
  facturen: InvoicesTab,
  verkoop: SalesTab,
  bezoeken: ContactsTab,
  gegevens: DetailsTab,
  geschiedenis: HistoryTab,
};

function CustomerContent({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<Parameters<Open>[0] | null>(null);
  const { data, error, loading, reload } = useLoad(`crm-${id}`, () => fetchCrmCustomer(id));

  const requested = params.get('tab');
  if (requested && PROGRAM_TABS.includes(requested)) {
    return (
      <Navigate
        replace
        to={`${paths.dashboard.klantkaart.customerProgram(id)}?tab=${requested}`}
      />
    );
  }
  const tab: TabKey = TABS.find(([key]) => key === requested)?.[0] ?? 'overzicht';

  // A tab starts clean: the filters of the customer list do not travel along.
  const goTo = (next: TabKey, extra: Record<string, string> = {}) =>
    setParams({
      ...(next !== 'overzicht' && { tab: next }),
      ...Object.fromEntries(Object.entries(extra).filter(([, value]) => value)),
    });

  if (!data) {
    return (
      <>
        <Crumbs last={<span>…</span>} />
        <Panel>
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        </Panel>
      </>
    );
  }

  const Content = tab === 'klanten' ? null : CONTENT[tab];
  const close = () => setDialog(null);
  const dialogProps = { data, onClose: close, onDone: reload };

  return (
    <>
      <Crumbs last={<span>{data.customer.relation_code ?? data.customer.name}</span>} />
      <CustomerHeader data={data} open={setDialog} />

      <TabBar value={tab} onChange={(next) => goTo(next)} tabs={TABS} />

      {error && (
        <Box sx={{ mb: 2 }}>
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        </Box>
      )}

      {Content ? (
        <Content data={data} open={setDialog} reload={reload} goTo={goTo} />
      ) : (
        <CustomerFilter />
      )}

      {dialog === 'note' && <NoteDialog {...dialogProps} />}
      {dialog === 'follow-up' && <FollowUpDialog {...dialogProps} />}
      {(dialog === 'profile' || dialog === 'contact' || dialog === 'details') && (
        <EditDialog {...dialogProps} part={dialog} />
      )}
    </>
  );
}

export default function CrmCustomerView() {
  const { id = '' } = useParams();

  return (
    <CrmTheme>
      {/* A new key drops the previous customer's data when the id changes. */}
      <CustomerContent key={id} id={id} />
    </CrmTheme>
  );
}
