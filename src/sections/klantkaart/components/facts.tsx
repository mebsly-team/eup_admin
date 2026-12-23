import Box from '@mui/material/Box';

// ----------------------------------------------------------------------

/** Label and value pairs; empty values are left out. */
export default function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        rowGap: 1,
        columnGap: 2,
        typography: 'body2',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: 'minmax(140px, max-content) minmax(0, 1fr)',
        },
      }}
    >
      {rows
        .filter(([, value]) => value !== '' && value !== null && value !== undefined)
        .map(([label, value]) => (
          <Box key={label} sx={{ display: 'contents' }}>
            <Box component="dt" sx={{ color: 'text.secondary' }}>
              {label}
            </Box>
            <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
              {value}
            </Box>
          </Box>
        ))}
    </Box>
  );
}
