import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import { Theme, SxProps } from '@mui/material/styles';
import EditIcon from '@mui/icons-material/EditOutlined';
import TableContainer from '@mui/material/TableContainer';

import { RouterLink } from 'src/routes/components';

import { tone } from './theme';
import { Tone } from './format';

// ----------------------------------------------------------------------

export const GAP = 2;

/** Two thirds and one third, as every tab of the design; one column on a phone. */
export function Columns({ main, aside }: { main: React.ReactNode; aside: React.ReactNode }) {
  const column = { display: 'grid', gap: GAP, gridTemplateColumns: 'minmax(0, 1fr)' };
  return (
    <Box
      sx={{
        display: 'grid',
        gap: GAP,
        alignItems: 'start',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2.1fr) minmax(0, 1fr)' },
      }}
    >
      <Box sx={column}>{main}</Box>
      <Box sx={column}>{aside}</Box>
    </Box>
  );
}

type PanelProps = {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  sx?: SxProps<Theme>;
};

export function Panel({ title, action, children, sx }: PanelProps) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={[
        (theme) => ({
          p: { xs: 2, sm: 2.5 },
          borderRadius: '14px',
          bgcolor: 'background.paper',
          border: `1px solid ${tone(theme).line}`,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {title && (
        <Stack
          direction="row"
          flexWrap="wrap"
          useFlexGap
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1.5, minHeight: 32 }}
        >
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>
            {title}
          </Typography>
          {action}
        </Stack>
      )}
      {children}
    </Box>
  );
}

export function EditButton({ onClick, label }: { onClick: VoidFunction; label: string }) {
  return (
    <Button
      size="small"
      color="primary"
      onClick={onClick}
      aria-label={label}
      startIcon={<EditIcon />}
      sx={{ mr: -1 }}
    >
      Bewerken
    </Button>
  );
}

export function Pill({ children, color }: { children: React.ReactNode; color: Tone }) {
  return (
    <Box
      component="span"
      sx={(theme) => {
        const t = tone(theme);
        const [bg, text] = {
          mint: [t.mint, t.mintText],
          yellow: [t.yellow, t.yellowText],
          red: [t.red, t.redText],
          grey: [t.head, theme.palette.text.secondary],
        }[color];
        return {
          px: 1.25,
          py: 0.5,
          fontSize: 12,
          fontWeight: 700,
          lineHeight: 1.35,
          borderRadius: 99,
          whiteSpace: 'nowrap',
          display: 'inline-block',
          bgcolor: bg,
          color: text,
        };
      }}
    >
      {children}
    </Box>
  );
}

/** Label above value, with a line under every pair but the last. */
export function Pairs({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([label, value]) => (
        <Box
          key={label}
          sx={(theme) => ({
            py: 1.5,
            borderBottom: `1px solid ${tone(theme).line}`,
            '&:first-of-type': { pt: 0 },
            '&:last-of-type': { pb: 0, borderBottom: 0 },
          })}
        >
          <Box component="dt" sx={{ fontSize: 13, color: 'text.secondary', mb: 0.5 }}>
            {label}
          </Box>
          <Box component="dd" sx={{ m: 0, fontSize: 14, overflowWrap: 'anywhere' }}>
            {value || (
              <Box component="span" sx={{ color: 'text.secondary' }}>
                Niet ingevuld
              </Box>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// ----------------------------------------------------------------------

export type Column = { label: string; align?: 'right'; hideOnPhone?: boolean };

export function DataTable({
  columns,
  rows,
  label,
}: {
  label: string;
  columns: Column[];
  rows: { key: React.Key; cells: React.ReactNode[] }[];
}) {
  const hide = (column: Column) =>
    column.hideOnPhone ? { display: { xs: 'none', sm: 'table-cell' } } : {};

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table
        aria-label={label}
        sx={(theme) => ({
          '& th, & td': { px: { xs: 0.5, sm: 1.25 }, fontSize: { xs: 13, sm: 14 } },
          '& th': {
            py: 1.25,
            fontSize: 13,
            fontWeight: 500,
            bgcolor: tone(theme).head,
            color: 'text.secondary',
            borderBottom: 0,
          },
          '& tbody td': { py: 1.5, borderBottom: `1px solid ${tone(theme).line}` },
          '& tbody tr:last-of-type td': { borderBottom: 0 },
        })}
      >
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell
                key={column.label}
                align={column.align}
                sx={{ ...hide(column), ...(column.align && { whiteSpace: { sm: 'nowrap' } }) }}
              >
                {column.label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              {row.cells.map((cell, index) => (
                <TableCell
                  key={columns[index].label}
                  align={columns[index].align}
                  sx={{
                    ...hide(columns[index]),
                    ...(columns[index].align === 'right' && {
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }),
                  }}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link component={RouterLink} href={href} color="primary" sx={{ fontWeight: 700 }}>
      {children}
    </Link>
  );
}

export function NoWrap({ children }: { children: React.ReactNode }) {
  return (
    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
      {children}
    </Box>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="body2" sx={{ py: 2, color: 'text.secondary' }}>
      {children}
    </Typography>
  );
}
