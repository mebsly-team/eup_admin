import Stack from '@mui/material/Stack';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';

// ----------------------------------------------------------------------

type Props = {
  count: number;
  page: number;
  pageSize: number;
  onChange: (page: number) => void;
};

export default function Pager({ count, page, pageSize, onChange }: Props) {
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      useFlexGap
      spacing={2}
      alignItems="center"
      justifyContent="space-between"
      sx={{ p: 2 }}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {count} {count === 1 ? 'resultaat' : 'resultaten'}
      </Typography>
      {count > pageSize && (
        <Pagination
          count={Math.ceil(count / pageSize)}
          page={page}
          onChange={(_, next) => onChange(next)}
        />
      )}
    </Stack>
  );
}
