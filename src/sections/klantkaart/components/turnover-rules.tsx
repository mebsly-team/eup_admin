import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import Label, { LabelColor } from 'src/components/label';

import { euro } from '../constants';
import { TurnoverRules } from '../types';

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

const list = (rules: TurnoverRules): Rule[] => [
  {
    title: 'Checkpoints',
    value: rules.checkpoints_cents.map((cents) => euro(cents, true)).join(', '),
    state: 'fixed',
    text: `Omzet per kalenderjaar. De balk loopt tot ${euro(
      rules.max_cents,
      true
    )}; na het laatste checkpoint komt er dat jaar geen bonus meer bij.`,
  },
  {
    title: 'Bonus per checkpoint',
    value: euro(rules.bonus_cents, true),
    state: 'fixed',
    text: `Hoogstens ${euro(
      rules.bonus_cents * rules.checkpoints_cents.length,
      true
    )} per jaar, exclusief btw.`,
  },
  {
    title: 'Bonustegoed',
    value: 'Een toegekende bonus wordt tegoed op het account, inclusief btw',
    state: 'fixed',
    text: 'De klant kiest per bestelling of hij het tegoed gebruikt, bij elke betaalwijze. Het totaal van de bestelling en de factuur blijven gelijk; de creditfactuur maakt u zelf en verrekent u in de boekhouding.',
  },
  { title: 'Wie doet mee', value: 'Elke klant, vanaf het aanmaken van het account', state: 'fixed' },
  { title: 'Telt mee', value: 'Zodra een bestelling is gefactureerd', state: 'fixed' },
  { title: 'Grondslag', value: rules.base_label, state: 'fixed' },
  {
    title: 'Betaling uiterlijk op de vervaldatum',
    value: 'Voorwaarde voor de bonus',
    state: 'manual',
    text: `Ligt de vervaldatum minder dan ${rules.payment_days} dagen na de factuurdatum, dan geldt ${rules.payment_days} dagen. Er is geen betaaldatum in het systeem: controleer bij het toekennen zelf wanneer de facturen zijn betaald. U mag bij uitzondering toch toekennen.`,
  },
  {
    title: 'Jaarovergang',
    value: 'Op 1 januari begint de omzet opnieuw op nul',
    state: 'fixed',
    text: 'Omzet die op 31 december geen checkpoint heeft bereikt, vervalt. Een checkpoint dat uiterlijk 31 december is bereikt, houdt recht op de bonus.',
  },
  {
    title: 'Retour of correctie',
    value: 'Gaat van de omzet af',
    state: 'fixed',
    text: 'Na een toegekende bonus gaat het bedrag af van de omzet op weg naar het volgende checkpoint.',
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
