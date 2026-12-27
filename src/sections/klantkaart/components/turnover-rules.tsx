import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import Label, { LabelColor } from 'src/components/label';

import { TurnoverRules } from '../types';
import { euro, percent } from '../constants';

// ----------------------------------------------------------------------

type Rule = {
  title: string;
  value: string;
  state: 'fixed' | 'manual';
  text?: string;
};

const STATE: Record<Rule['state'], { label: string; color: LabelColor }> = {
  fixed: { label: 'Vastgelegd', color: 'success' },
  manual: { label: 'Handmatige controle', color: 'warning' },
};

// The last rate also applies to every later round.
const perRound = (rates: TurnoverRules['round_rates']) => {
  const text = rates
    .map(
      (item, index) =>
        `ronde ${item.round}${index === rates.length - 1 ? ' en verder' : ''}: ${percent(
          item.rate
        )} (${euro(item.discount_cents, true)})`
    )
    .join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const list = (rules: TurnoverRules): Rule[] => [
  { title: 'Drempel per ronde', value: euro(rules.threshold_cents, true), state: 'fixed' },
  { title: 'Telt mee', value: 'Zodra een bestelling is gefactureerd', state: 'fixed' },
  { title: 'Grondslag', value: rules.base_label, state: 'fixed' },
  {
    title: 'Korting per ronde',
    value: perRound(rules.round_rates),
    state: 'fixed',
    text: `Berekend over ${euro(
      rules.threshold_cents,
      true
    )} exclusief btw. De klant krijgt een creditfactuur.`,
  },
  {
    title: 'Betaling uiterlijk op de vervaldatum',
    value: 'Voorwaarde voor de korting',
    state: 'manual',
    text: `Ligt de vervaldatum minder dan ${rules.payment_days} dagen na de factuurdatum, dan geldt ${rules.payment_days} dagen. Er is geen betaaldatum in het systeem: controleer bij het toekennen zelf wanneer de facturen zijn betaald. U mag bij uitzondering toch toekennen.`,
  },
  {
    title: 'Jaarovergang',
    value: 'Op 1 januari begint een nieuwe eerste ronde op nul',
    state: 'fixed',
    text: 'Omzet onder de drempel vervalt op 31 december. Een drempel die uiterlijk 31 december is bereikt, houdt recht op korting.',
  },
  {
    title: 'Correctie na een gesloten ronde',
    value: 'Gaat van de lopende ronde af',
    state: 'fixed',
    text: 'Gemarkeerd als late correctie.',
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
            <Typography variant="body2">{rule.value}</Typography>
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
