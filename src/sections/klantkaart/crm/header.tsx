import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import Typography from '@mui/material/Typography';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import EditIcon from '@mui/icons-material/EditOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import PhoneIcon from '@mui/icons-material/PhoneOutlined';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import {
  toWhatsAppNumber,
  countryCallingCode,
} from 'src/components/whatsapp-share/whatsapp-share-dialog';

import { Pill } from './ui';
import { tone } from './theme';
import { Open } from './panels';
import { CrmDetail } from '../types';
import { CUSTOMER_TYPE } from '../constants';

// ----------------------------------------------------------------------

export function Crumbs({ last }: { last?: React.ReactNode }) {
  return (
    <Breadcrumbs separator="›" sx={{ mb: 2, fontSize: 13 }}>
      <Link component={RouterLink} href={paths.dashboard.user.list} color="inherit">
        Klanten
      </Link>
      {last ? (
        <Link component={RouterLink} href={paths.dashboard.klantkaart.root} color="inherit">
          Klantkaart
        </Link>
      ) : (
        <span>Klantkaart</span>
      )}
      {last}
    </Breadcrumbs>
  );
}

export const initials = (name: string) => {
  const words = name.split(/[\s.]+/).filter((word) => /^[\p{L}\d]/u.test(word));
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
};

export default function CustomerHeader({ data, open }: { data: CrmDetail; open: Open }) {
  const { customer } = data;
  const phone = customer.mobile || customer.phone;
  const callingCode = countryCallingCode(customer.address?.country);
  // The two number fields are often filled in the other way round: take the one
  // that is a mobile number (06, or 04 in Belgium).
  const numbers = [customer.mobile, customer.phone].map((raw) => toWhatsAppNumber(raw, callingCode));
  const whatsapp = numbers.find((number) => /^(316|324)/.test(number)) || numbers.find(Boolean) || '';
  const outlined = { variant: 'outlined', color: 'inherit' } as const;
  const { klantkaart, order } = paths.dashboard;

  return (
    <Stack
      direction={{ xs: 'column', lg: 'row' }}
      spacing={2}
      alignItems={{ lg: 'center' }}
      justifyContent="space-between"
    >
      <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
        <Box
          aria-hidden
          sx={(theme) => ({
            width: 56,
            height: 56,
            flexShrink: 0,
            fontSize: 20,
            fontWeight: 700,
            display: 'grid',
            borderRadius: '14px',
            placeItems: 'center',
            bgcolor: tone(theme).mint,
            color: tone(theme).mintText,
          })}
        >
          {initials(customer.name)}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} alignItems="center">
            <Typography
              component="h1"
              sx={{
                fontWeight: 700,
                lineHeight: 1.25,
                overflowWrap: 'anywhere',
                fontSize: { xs: 22, sm: 26 },
              }}
            >
              {customer.name}
            </Typography>
            <Pill color={customer.is_active ? 'mint' : 'red'}>
              {customer.is_active ? '● Actief' : '● Niet actief'}
            </Pill>
          </Stack>
          <Typography sx={{ mt: 0.25, fontSize: 13, color: 'text.secondary' }}>
            {[
              customer.relation_code,
              CUSTOMER_TYPE[customer.type] ?? customer.type,
              customer.address?.city,
            ]
              .filter(Boolean)
              .join(' · ')}
            {customer.classification && (
              <>
                {' · '}
                <Box component="strong" sx={{ color: (theme) => tone(theme).mintText }}>
                  {customer.classification}
                </Box>
              </>
            )}
          </Typography>
        </Box>
      </Stack>

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={1}
        sx={{
          flexShrink: 0,
          '& .MuiButton-root': { minHeight: 40, fontSize: 13, whiteSpace: 'nowrap' },
          '& .MuiButton-outlinedInherit': { bgcolor: 'background.paper' },
        }}
      >
        <Button
          {...outlined}
          startIcon={<PhoneIcon />}
          disabled={!phone}
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
        >
          Bellen
        </Button>
        <Button
          {...outlined}
          startIcon={<WhatsAppIcon />}
          disabled={!whatsapp}
          href={`https://wa.me/${whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp
        </Button>
        <Button {...outlined} startIcon={<EditIcon />} onClick={() => open('note')}>
          Notitie
        </Button>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          component={RouterLink}
          href={`${order.new}?customer=${customer.id}`}
        >
          Nieuwe order
        </Button>
        <Button {...outlined} component={RouterLink} href={klantkaart.customerProgram(customer.id)}>
          Partnerprogramma
        </Button>
        <Button
          component={RouterLink}
          href={klantkaart.customerPreview(customer.id)}
          sx={(theme) => ({
            px: 1.5,
            bgcolor: tone(theme).mint,
            color: tone(theme).mintText,
            '&:hover': { bgcolor: tone(theme).panelLine },
          })}
        >
          Klantweergave
        </Button>
      </Stack>
    </Stack>
  );
}
