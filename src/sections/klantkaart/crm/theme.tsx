import { useMemo } from 'react';

import GlobalStyles from '@mui/material/GlobalStyles';
import { Theme, useTheme, createTheme, ThemeProvider } from '@mui/material/styles';

import { componentsOverrides } from 'src/theme/overrides';

// ----------------------------------------------------------------------

/** Colours of the customer screens, taken from the approved design. */
export const tone = (theme: Theme) =>
  theme.palette.mode === 'light'
    ? {
        page: '#F3F5F5',
        line: '#E1E8E6',
        head: '#F5F8F9',
        mint: '#D9F2E6',
        mintText: '#1D6B4F',
        panel: '#E1F3EC',
        panelLine: '#BFE2D4',
        red: '#FCEFE9',
        redText: '#A63D28',
        yellow: '#FBF3D7',
        yellowText: '#7D5700',
        bar: '#368C73',
        barPrevious: '#D6DFE3',
      }
    : {
        page: theme.palette.background.default,
        line: 'rgba(145, 158, 171, 0.2)',
        head: 'rgba(145, 158, 171, 0.08)',
        mint: 'rgba(77, 182, 146, 0.18)',
        mintText: '#8FDCC0',
        panel: 'rgba(77, 182, 146, 0.12)',
        panelLine: 'rgba(77, 182, 146, 0.3)',
        red: 'rgba(255, 122, 92, 0.16)',
        redText: '#FFAE9B',
        yellow: 'rgba(255, 200, 80, 0.16)',
        yellowText: '#FFD984',
        bar: '#4DB692',
        barPrevious: '#56636D',
      };

/** The admin theme with the greens and greys of the design, dialogs included. */
export function CrmTheme({ children }: { children: React.ReactNode }) {
  const outer = useTheme();

  const theme = useMemo(() => {
    const light = outer.palette.mode === 'light';
    const next = createTheme({
      ...outer,
      components: {},
      palette: {
        ...outer.palette,
        primary: {
          ...outer.palette.primary,
          lighter: '#D9F2E6',
          light: light ? '#5FA98F' : '#8FDCC0',
          main: light ? '#286B54' : '#4DB692',
          dark: light ? '#1E5441' : '#3C9C7B',
          darker: '#143B2D',
          contrastText: light ? '#FFFFFF' : '#0F2A20',
        },
        ...(light && {
          text: { ...outer.palette.text, primary: '#17282E', secondary: '#586970' },
        }),
      },
    });
    next.components = componentsOverrides(next);
    return next;
  }, [outer]);

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyles styles={{ body: { backgroundColor: tone(theme).page } }} />
      {children}
    </ThemeProvider>
  );
}
