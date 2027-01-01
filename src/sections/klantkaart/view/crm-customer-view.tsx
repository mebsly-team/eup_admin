import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';

import { Panel } from '../crm/ui';
import TabBar from '../crm/tab-bar';
import { Open } from '../crm/panels';
import { useLoad } from '../use-load';
import { CrmTheme } from '../crm/theme';
import { fetchCrmCustomer } from '../api';
import PartnerTab from '../crm/partner-tab';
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

// Tabs of the former partner screen, and where their content is now.
const MOVED: Record<string, TabKey> = {
  aanmelden: 'partner',
  omzet: 'partner',
  overeenkomsten: 'partner',
  producten: 'verkoop',
  notities: 'bezoeken',
  historie: 'geschiedenis',
};

const CONTENT = {
  overzicht: OverviewTab,
  bestellingen: OrdersTab,
  facturen: InvoicesTab,
  verkoop: SalesTab,
  partner: PartnerTab,
  bezoeken: ContactsTab,
  gegevens: DetailsTab,
  geschiedenis: HistoryTab,
};

function CustomerContent({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<Parameters<Open>[0] | null>(null);
  const { data, error, loading, reload } = useLoad(`crm-${id}`, () => fetchCrmCustomer(id));

  const requested = params.get('tab') ?? '';
  // Business customers and consumers both save for a bonus, each with their own steps.
  const tabs = TABS.filter(
    ([key]) => key !== 'partner' || ['b2b', 'b2c'].includes(data?.customer.segment ?? '')
  );
  const wanted = MOVED[requested] ?? requested;
  const tab: TabKey = tabs.find(([key]) => key === wanted)?.[0] ?? 'overzicht';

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

      <TabBar value={tab} onChange={(next) => goTo(next)} tabs={tabs} />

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
