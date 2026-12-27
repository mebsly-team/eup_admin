import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import { tone } from './theme';

// ----------------------------------------------------------------------

type Props<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  tabs: readonly (readonly [T, string])[];
};

export default function TabBar<T extends string>({ value, onChange, tabs }: Props<T>) {
  return (
    <Tabs
      value={value}
      onChange={(_, next) => onChange(next)}
      variant="scrollable"
      scrollButtons="auto"
      aria-label="Onderdelen van deze klant"
      sx={{
        my: 2.5,
        borderBottom: (theme) => `1px solid ${tone(theme).line}`,
        '& .MuiTab-root': {
          fontSize: 14,
          fontWeight: 600,
          minHeight: 48,
          '&:not(:last-of-type)': { mr: { xs: 2.5, md: 3 } },
        },
        '& .MuiTab-root.Mui-selected': { color: 'primary.main' },
        '& .MuiTabs-indicator': { bgcolor: 'primary.main' },
      }}
    >
      {tabs.map(([key, label]) => (
        <Tab key={key} value={key} label={label} />
      ))}
    </Tabs>
  );
}
