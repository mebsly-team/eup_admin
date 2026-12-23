import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import Label, { LabelColor } from 'src/components/label';

import { TurnoverRules } from '../types';
import { euro, percent } from '../constants';

// ----------------------------------------------------------------------

type Rule = {
  title: string;
  value?: string;
  state: 'fixed' | 'provisional' | 'concept' | 'open';
  text?: string;
};

const STATE: Record<Rule['state'], { label: string; color: LabelColor }> = {
  fixed: { label: 'Vastgelegd', color: 'success' },
  provisional: { label: 'Voorlopig', color: 'warning' },
  concept: { label: 'Concept', color: 'warning' },
  open: { label: 'Nog te bepalen', color: 'error' },
};

const joinDutch = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} en ${items[items.length - 1]}` : items[0];

const list = (rules: TurnoverRules): Rule[] => [
  { title: 'Drempel per cyclus', value: euro(rules.threshold_cents, true), state: 'fixed' },
  { title: 'Telt mee', value: 'Zodra een bestelling is gefactureerd', state: 'fixed' },
  {
    title: 'Grondslag',
    value: rules.base_label,
    state: 'provisional',
    text: 'Nog te bevestigen: exclusief of inclusief btw, met of zonder verzendkosten.',
  },
  {
    title: 'Kortingstarieven',
    value: joinDutch(rules.rates.map(percent)),
    state: 'concept',
    text: 'Welke omzet bij welk tarief hoort, ligt niet vast. U kiest het tarief per toekenning.',
  },
  {
    title: 'Betaling binnen 5 dagen',
    state: 'open',
    text: 'Er is geen betaaldatum in het systeem; controleer de betalingen zelf bij het toekennen.',
  },
  {
    title: 'Jaarovergang',
    state: 'open',
    text: 'Een nieuw jaar begint met een nieuwe cyclus. Wat er met het restsaldo van 31 december gebeurt, is niet vastgelegd.',
  },
  {
    title: 'Correctie na een gesloten cyclus',
    state: 'provisional',
    text: 'Gaat naar de lopende cyclus en is gemarkeerd als late correctie.',
  },
];

export default function TurnoverRulesList({ rules }: { rules: TurnoverRules }) {
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {list(rules).map((rule) => (
        <Box
          component="li"
          key={rule.title}
          sx={{
            px: 3,
            py: 1.5,
            display: 'grid',
            columnGap: 2,
            alignItems: 'start',
            gridTemplateColumns: 'minmax(0, 1fr) auto',
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          <Box>
            <Typography variant="subtitle2">{rule.title}</Typography>
            {rule.value && <Typography variant="body2">{rule.value}</Typography>}
          </Box>
          <Label color={STATE[rule.state].color}>{STATE[rule.state].label}</Label>
          {rule.text && (
            <Typography
              variant="caption"
              sx={{ gridColumn: '1 / -1', color: 'text.secondary', maxWidth: '72ch' }}
            >
              {rule.text}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}
