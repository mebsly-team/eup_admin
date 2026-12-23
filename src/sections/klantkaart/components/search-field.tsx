import { useRef, useState, useEffect } from 'react';

import TextField from '@mui/material/TextField';
import { Theme, SxProps } from '@mui/material/styles';
import InputAdornment from '@mui/material/InputAdornment';

import Iconify from 'src/components/iconify';

// ----------------------------------------------------------------------

const SEARCH_DELAY = 400;

type Props = {
  value: string;
  onSearch: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  sx?: SxProps<Theme>;
};

export default function SearchField({ value, onSearch, placeholder, autoFocus, sx }: Props) {
  const [query, setQuery] = useState(value);
  const committed = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // Follow changes made elsewhere (reset, back button).
  useEffect(() => {
    if (value !== committed.current) {
      clearTimeout(timer.current);
      committed.current = value;
      setQuery(value);
    }
  }, [value]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setQuery(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      committed.current = next.trim();
      onSearch(next.trim());
    }, SEARCH_DELAY);
  };

  return (
    <TextField
      size="small"
      type="search"
      value={query}
      onChange={handleChange}
      placeholder={placeholder}
      autoFocus={autoFocus}
      inputProps={{ 'aria-label': placeholder }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
          </InputAdornment>
        ),
      }}
      sx={sx}
    />
  );
}
