import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { alpha } from '@mui/material/styles';

import Label from 'src/components/label';

// ----------------------------------------------------------------------

type Props = {
  value: string;
  onChange: (value: string) => void;
  tabs: { value: string; label: string; count?: number }[];
  label: string;
};

export default function StatusTabs({ value, onChange, tabs, label }: Props) {
  return (
    <Tabs
      value={value}
      onChange={(_, next) => onChange(next)}
      variant="scrollable"
      scrollButtons="auto"
      aria-label={label}
      sx={{
        px: 2,
        boxShadow: (theme) => `inset 0 -2px 0 0 ${alpha(theme.palette.grey[500], 0.08)}`,
      }}
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.value}
          value={tab.value}
          label={tab.label}
          iconPosition="end"
          icon={
            tab.count === undefined ? undefined : (
              <Label
                variant={tab.value === value ? 'filled' : 'soft'}
                color={tab.value === value ? 'primary' : 'default'}
              >
                {tab.count}
              </Label>
            )
          }
        />
      ))}
    </Tabs>
  );
}
