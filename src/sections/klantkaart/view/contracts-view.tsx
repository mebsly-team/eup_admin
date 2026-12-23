import { useSearchParams } from 'react-router-dom';

import Card from '@mui/material/Card';

import { useLoad } from '../use-load';
import { fetchContracts } from '../api';
import Pager from '../components/pager';
import { ContractStatus } from '../types';
import { useKlantkaart } from '../context';
import PageHead from '../components/page-head';
import { DataState } from '../components/states';
import StatusTabs from '../components/status-tabs';
import TemplatesCard from '../components/templates-card';
import { PAGE_SIZE, CONTRACT_STATUS } from '../constants';
import ContractsTable from '../components/contracts-table';

// ----------------------------------------------------------------------

const TABS = [
  { value: 'all', label: 'Alle' },
  ...(Object.keys(CONTRACT_STATUS) as ContractStatus[]).map((value) => ({
    value,
    label: CONTRACT_STATUS[value].label,
  })),
];

export default function ContractsView() {
  const { reloadSummary } = useKlantkaart();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, error, loading, reload } = useLoad(`${status}|${page}`, () =>
    fetchContracts({
      page,
      page_size: PAGE_SIZE,
      status: status === 'all' ? undefined : status,
    })
  );

  const refresh = () => {
    reload();
    reloadSummary();
  };

  return (
    <>
      <PageHead
        title="Overeenkomsten"
        lead="Akkoord gegeven via het account of vastgelegd op papier. Een overeenkomst waarop akkoord is gegeven blijft ongewijzigd, aanpassen kan alleen met een nieuwe versie."
      />

      <Card>
        <StatusTabs
          label="Status van de overeenkomst"
          value={status}
          onChange={(value) =>
            setParams(value === 'all' ? {} : { status: value }, { replace: true })
          }
          tabs={TABS.map((tab) => ({
            ...tab,
            count: data?.counts[tab.value as ContractStatus | 'all'],
          }))}
        />

        <DataState data={data} error={error} loading={loading} onRetry={reload}>
          {(result) => (
            <>
              <ContractsTable
                contracts={result.results}
                latestVersion={result.latest_version}
                emptyText={
                  status === 'all'
                    ? 'Overeenkomsten ontstaan bij een kaartaanvraag.'
                    : 'Kies een andere status om overeenkomsten te zien.'
                }
                onChanged={refresh}
              />
              <Pager
                count={result.count}
                page={page}
                pageSize={PAGE_SIZE}
                onChange={(value) => {
                  const next = new URLSearchParams(params);
                  next.set('page', String(value));
                  setParams(next, { replace: true });
                }}
              />
            </>
          )}
        </DataState>
      </Card>

      <TemplatesCard onChanged={refresh} />
    </>
  );
}
