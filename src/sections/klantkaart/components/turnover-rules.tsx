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
    value: rules.step_cents
      ? `Elke ${euro(rules.step_cents, true)} omzet`
      : rules.checkpoints_cents.map((cents) => euro(cents, true)).join(', '),
    state: 'fixed',
    text: 'Omzet per kalenderjaar. Er is geen maximum: na elk checkpoint volgt een nieuw.',
  },
  {
    title: 'Bonus per checkpoint',
    // One amount for every checkpoint, or the first ones with their own.
    value: (rules.table ?? []).every((row) => row.bonus_cents === rules.repeat_bonus_cents)
      ? euro(rules.repeat_bonus_cents ?? rules.bonus_cents, true)
      : (rules.table ?? [])
          .map((row) => `${euro(row.at_cents, true)}: ${euro(row.bonus_cents, true)}`)
          .join(' · '),
    state: 'fixed',
    text: `${
      (rules.table ?? []).every((row) => row.bonus_cents === rules.repeat_bonus_cents)
        ? 'Bij elk checkpoint, zonder einde.'
        : `Daarna ${euro(
            rules.repeat_bonus_cents ?? rules.bonus_cents,
            true
          )} bij elk volgend checkpoint.`
    } Samen ${euro((rules.table ?? []).at(-1)?.total_bonus_cents ?? 0, true)} bij ${euro(
      (rules.table ?? []).at(-1)?.at_cents ?? 0,
      true
    )} omzet. Exclusief btw.`,
  },
  {
    title: 'Bonustegoed',
    value: 'Een toegekende bonus wordt tegoed op het account, inclusief btw',
    state: 'fixed',
    text: 'De klant kiest per bestelling of hij het tegoed gebruikt, bij elke betaalwijze. Het totaal van de bestelling en de factuur blijven gelijk; de creditfactuur maakt u zelf en verrekent u in de boekhouding.',
  },
  {
    title: 'Wie doet mee',
    value: 'Elke klant, vanaf het aanmaken van het account',
    state: 'fixed',
  },
  { title: 'Telt mee', value: 'Zodra een bestelling is gefactureerd', state: 'fixed' },
  { title: 'Grondslag', value: rules.base_label, state: 'fixed' },
  {
    title: 'Bestelling met bonustegoed',
    value: 'Telt niet mee voor de omzet',
    state: 'fixed',
    text: 'Een bestelling waarbij de klant bonustegoed gebruikt, levert geen nieuwe bonus op. Verzendkosten en retouren tellen ook niet mee.',
  },
  rules.automatic
    ? {
        title: 'Bonus automatisch',
        value: 'Zodra de bestellingen zijn betaald',
        state: 'fixed',
        text: 'Deze klant is particulier: de bonus wordt vanzelf bijgeschreven zodra alle bestellingen die meetellen voor het checkpoint op betaald staan. Een onbetaalde bestelling laat de bonus wachten. U mag hem bij uitzondering ook zelf toekennen.',
      }
    : {
        title: 'Betaling uiterlijk op de vervaldatum',
        value: 'Voorwaarde voor de bonus',
        state: 'manual',
        text: `Ligt de vervaldatum minder dan ${rules.payment_days} dagen na de factuurdatum, dan geldt ${rules.payment_days} dagen. Er is geen betaaldatum in het systeem: controleer bij het toekennen zelf wanneer de facturen zijn betaald. U mag bij uitzondering toch toekennen.`,
      },
  ...(rules.consumer
    ? [
        {
          title: 'Particuliere klanten',
          value: `Elke ${euro(rules.consumer.step_cents ?? 0, true)} omzet: ${euro(
            rules.consumer.repeat_bonus_cents ?? rules.consumer.bonus_cents,
            true
          )} bonus`,
          state: 'fixed' as const,
          text: 'Eigen, kleinere stappen, exclusief btw en zonder maximum. De bonus wordt vanzelf bijgeschreven zodra de bestellingen van het checkpoint op betaald staan; u hoeft niets toe te kennen.',
        },
      ]
    : []),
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
