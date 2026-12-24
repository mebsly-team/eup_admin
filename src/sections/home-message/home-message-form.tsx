import { addDays } from 'date-fns';
import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import Autocomplete from '@mui/material/Autocomplete';
import ToggleButton from '@mui/material/ToggleButton';
import FormControlLabel from '@mui/material/FormControlLabel';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import axiosInstance from 'src/utils/axios';
import { fDate } from 'src/utils/format-time';

import { IMAGE_FOLDER_PATH } from 'src/config-global';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import ImageGallery from 'src/components/imageGallery';

import { campaignSlug, campaignStatus, CAMPAIGN_STATUS } from 'src/sections/campaign/campaign-utils';

import { ICampaignItem } from 'src/types/campaign';
import {
  IHomeMessage,
  IHomeMessageKind,
  IHomeMessageShop,
  IHomeMessageFrequency,
} from 'src/types/home-message';

import HomeMessagePreview from './home-message-preview';
import { KINDS, SHOPS, errorText, FREQUENCIES, isValidLink } from './home-message-utils';

// ----------------------------------------------------------------------

const MAX = { title: 80, highlight: 40, message: 400, button_text: 30 };

const HIGHLIGHT_HINT: Record<IHomeMessageKind, string> = {
  promotion: 'Staat heel groot, bijvoorbeeld "20% korting"',
  announcement: 'Staat groot, bijvoorbeeld "25 december t/m 1 januari"',
  warning: 'Het belangrijkste in één regel, bijvoorbeeld "Reken op 1 dag extra"',
};

type Props = {
  current?: IHomeMessage;
  // A pop-up to copy into a new one ("Dupliceren").
  template?: IHomeMessage;
};

export default function HomeMessageForm({ current, template }: Props) {
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();
  const source = current || template;

  const [values, setValues] = useState({
    kind: source?.kind || ('promotion' as IHomeMessageKind),
    title: source?.title || '',
    highlight: source?.highlight || '',
    message: source?.message || '',
    image: source?.image || '',
    image_fit: source?.image_fit || ('contain' as IHomeMessage['image_fit']),
    button_text: source?.button_text || '',
    button_link: source?.button_link || '',
    shop: source?.shop || ('both' as IHomeMessageShop),
    frequency: source?.frequency || ('once' as IHomeMessageFrequency),
    // A copy starts switched off, so it does not go live by accident.
    is_active: current ? current.is_active : !template,
    sort_order: String(source?.sort_order ?? 0),
  });
  const [startDate, setStartDate] = useState<Date | null>(
    current ? new Date(current.start_date) : new Date()
  );
  const [endDate, setEndDate] = useState<Date | null>(
    current?.end_date ? new Date(current.end_date) : null
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const [previewShop, setPreviewShop] = useState<'kooptop' | 'europowerbv'>(
    source?.shop === 'europowerbv' ? 'europowerbv' : 'kooptop'
  );
  const [links, setLinks] = useState<{ label: string; link: string }[]>([]);

  // The pages of the running campaigns, as suggestions for the button's link.
  useEffect(() => {
    axiosInstance
      .get('/campaigns/?status=active')
      .then(({ data }) => {
        const campaigns: ICampaignItem[] = Array.isArray(data) ? data : data?.results || [];
        setLinks(
          campaigns
            .filter((campaign) => campaign.product_count > 0 && campaignSlug(campaign.name))
            .map((campaign) => ({ label: campaign.name, link: `/acties/${campaignSlug(campaign.name)}` }))
        );
      })
      .catch(console.error);
  }, []);

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    if (key === 'shop' && value !== 'both') setPreviewShop(value as 'kooptop' | 'europowerbv');
  };

  const valid = (date: Date | null) => !!date && !Number.isNaN(date.getTime());
  const datesInvalid = !valid(startDate) || (!!endDate && !valid(endDate));
  const endBeforeStart = !datesInvalid && !!endDate && endDate <= (startDate as Date);
  const status = campaignStatus(values.is_active, startDate, endDate);

  const periodHint = () => {
    if (datesInvalid) return 'Vul een geldige datum in.';
    if (endBeforeStart) return 'De einddatum moet na de startdatum liggen.';
    if (status === 'off') return 'De pop-up staat uit en is niet zichtbaar.';
    if (status === 'expired') return 'De einddatum is voorbij: de pop-up is niet meer zichtbaar.';
    if (status === 'scheduled')
      return `Wordt vanzelf zichtbaar op ${fDate(startDate as Date, 'dd MMM yyyy HH:mm')}.`;
    return endDate
      ? `Zichtbaar t/m ${fDate(endDate, 'dd MMM yyyy HH:mm')}.`
      : 'Zichtbaar tot u hem uitzet.';
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const link = values.button_link.trim();
    const found: Record<string, string> = {};
    if (!values.title.trim()) found.title = 'Vul een titel in';
    if (!isValidLink(link)) found.button_link = 'Begin met / (pagina in de webshop) of met https://';
    if (!/^\d+$/.test(values.sort_order)) found.sort_order = 'Vul een heel getal in';
    setErrors(found);
    if (Object.keys(found).length || datesInvalid || endBeforeStart) {
      enqueueSnackbar(Object.values(found)[0] || periodHint(), { variant: 'error' });
      return;
    }

    const body = {
      ...values,
      title: values.title.trim(),
      highlight: values.highlight.trim(),
      message: values.message.trim(),
      button_text: values.button_text.trim(),
      button_link: link,
      sort_order: Number(values.sort_order),
      start_date: (startDate as Date).toISOString(),
      end_date: endDate ? endDate.toISOString() : null,
    };
    setSaving(true);
    try {
      if (current) await axiosInstance.patch(`/home-messages/${current.id}/`, body);
      else await axiosInstance.post('/home-messages/', body);
      enqueueSnackbar('Pop-up opgeslagen');
      router.push(paths.dashboard.homeMessage.root);
    } catch (error) {
      console.error(error);
      if (error && typeof error === 'object') {
        setErrors(
          Object.fromEntries(
            Object.entries(error)
              .filter(([, messages]) => Array.isArray(messages))
              .map(([field, messages]) => [field, (messages as string[]).join(' ')])
          )
        );
      }
      enqueueSnackbar(errorText(error, 'Opslaan is niet gelukt'), { variant: 'error' });
      setSaving(false);
    }
  };

  const textField = (key: 'title' | 'highlight' | 'message' | 'button_text', label: string, hint = '') => (
    <TextField
      fullWidth
      label={label}
      value={values[key]}
      onChange={(event) => set(key, event.target.value)}
      error={!!errors[key]}
      inputProps={{ maxLength: MAX[key] }}
      multiline={key === 'message'}
      minRows={key === 'message' ? 3 : undefined}
      helperText={
        <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          <span>{errors[key] || hint}</span>
          <span>
            {values[key].length}/{MAX[key]}
          </span>
        </Box>
      }
    />
  );

  const renderKind = (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 2 }}>
        Soort
      </Typography>
      <Box
        role="radiogroup"
        aria-label="Soort pop-up"
        sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}
      >
        {(Object.keys(KINDS) as IHomeMessageKind[]).map((kind) => {
          const selected = values.kind === kind;
          return (
            <ButtonBase
              key={kind}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => set('kind', kind)}
              sx={{
                p: 2,
                borderRadius: 1.5,
                display: 'flex',
                textAlign: 'left',
                alignItems: 'flex-start',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                bgcolor: selected ? 'action.selected' : 'transparent',
                boxShadow: (theme) =>
                  selected
                    ? `inset 0 0 0 2px ${theme.palette.text.primary}`
                    : `inset 0 0 0 1px ${theme.palette.divider}`,
                '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 },
              }}
            >
              <Iconify icon={KINDS[kind].icon} width={24} sx={{ pointerEvents: 'none' }} />
              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                {KINDS[kind].label}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {KINDS[kind].hint}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Card>
  );

  const renderContent = (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 2.5 }}>
        Inhoud
      </Typography>
      <Stack spacing={2.5}>
        {textField('title', 'Titel')}
        {textField('highlight', 'Blikvanger (optioneel)', HIGHLIGHT_HINT[values.kind])}
        {textField('message', 'Tekst (optioneel)')}

        <Box>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box
              sx={{
                width: 96,
                height: 72,
                flexShrink: 0,
                borderRadius: 1,
                display: 'flex',
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.disabled',
                bgcolor: 'background.neutral',
              }}
            >
              {values.image ? (
                <Box
                  component="img"
                  alt=""
                  src={`${IMAGE_FOLDER_PATH}${values.image}`}
                  sx={{ width: 1, height: 1, objectFit: 'contain' }}
                />
              ) : (
                <Iconify icon="solar:gallery-bold" width={28} />
              )}
            </Box>
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
              <Button type="button" variant="outlined" color="inherit" onClick={() => setGalleryOpen(true)}>
                {values.image ? 'Afbeelding wijzigen' : 'Afbeelding kiezen'}
              </Button>
              {values.image && (
                <Button type="button" color="error" onClick={() => set('image', '')}>
                  Verwijderen
                </Button>
              )}
            </Stack>
          </Stack>
          {values.image && (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={values.image_fit}
              onChange={(_, value) => value && set('image_fit', value)}
              aria-label="Weergave van de afbeelding"
              sx={{ mt: 1.5 }}
            >
              <ToggleButton value="contain">Hele afbeelding</ToggleButton>
              <ToggleButton value="cover">Vlak vullen</ToggleButton>
            </ToggleButtonGroup>
          )}
        </Box>
      </Stack>
    </Card>
  );

  const renderButton = (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="h6">Knop</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2.5 }}>
        Zonder link sluit de knop de pop-up.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        {textField('button_text', 'Tekst op de knop')}
        <Autocomplete
          freeSolo
          fullWidth
          options={links}
          getOptionLabel={(option) => (typeof option === 'string' ? option : option.link)}
          inputValue={values.button_link}
          onInputChange={(_, value) => set('button_link', value)}
          renderOption={(props, option) => (
            <li {...props} key={option.link}>
              <Box>
                <Typography variant="body2">{option.label}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {option.link}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Link"
              placeholder="/acties/kerst"
              error={!!errors.button_link}
              helperText={errors.button_link || 'Pagina in de webshop (/…) of https://…'}
            />
          )}
        />
      </Stack>
    </Card>
  );

  const renderPlanning = (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 2.5 }}>
        Wanneer en voor wie
      </Typography>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <DateTimePicker
            label="Start"
            value={startDate}
            onChange={setStartDate}
            ampm={false}
            format="dd-MM-yyyy HH:mm"
            slotProps={{ textField: { fullWidth: true, error: !valid(startDate) } }}
          />
          <DateTimePicker
            label="Einde (optioneel)"
            value={endDate}
            onChange={setEndDate}
            ampm={false}
            format="dd-MM-yyyy HH:mm"
            slotProps={{
              textField: { fullWidth: true, error: endBeforeStart },
              field: { clearable: true },
            }}
          />
        </Stack>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
          <Chip
            label="Geen einddatum"
            variant={endDate ? 'outlined' : 'filled'}
            onClick={() => setEndDate(null)}
          />
          {[3, 7, 14].map((days) => (
            <Chip
              key={days}
              label={`${days} dagen`}
              variant="outlined"
              onClick={() =>
                setEndDate(
                  addDays(valid(startDate) && startDate! > new Date() ? startDate! : new Date(), days)
                )
              }
            />
          ))}
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            select
            fullWidth
            label="Webshop"
            value={values.shop}
            onChange={(event) => set('shop', event.target.value as IHomeMessageShop)}
          >
            {Object.entries(SHOPS).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            label="Hoe vaak"
            value={values.frequency}
            onChange={(event) => set('frequency', event.target.value as IHomeMessageFrequency)}
          >
            {Object.entries(FREQUENCIES).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Volgorde"
            type="number"
            value={values.sort_order}
            onChange={(event) => set('sort_order', event.target.value)}
            error={!!errors.sort_order}
            inputProps={{ min: 0, step: 1 }}
            sx={{ minWidth: 110 }}
          />
        </Stack>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Een bezoeker ziet per keer één pop-up, de laagste volgorde eerst. Met een nieuwe titel,
          blikvanger of startdatum krijgt iedereen de pop-up opnieuw te zien.
        </Typography>

        <Box>
          <FormControlLabel
            control={
              <Switch
                checked={values.is_active}
                onChange={(event) => set('is_active', event.target.checked)}
              />
            }
            label="Pop-up staat aan"
          />
          <Typography
            variant="body2"
            sx={{ color: datesInvalid || endBeforeStart ? 'error.main' : 'text.secondary' }}
          >
            {periodHint()}
          </Typography>
        </Box>
      </Stack>
    </Card>
  );

  const renderPreview = (
    <Card
      sx={{
        p: 2.5,
        width: 1,
        minWidth: 0,
        position: { lg: 'sticky' },
        // Below the dashboard's fixed header.
        top: { lg: 136 },
      }}
    >
      <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h6" sx={{ mr: 'auto' }}>
          Voorbeeld
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={previewShop}
          onChange={(_, value) => value && setPreviewShop(value)}
          aria-label="Webshop in het voorbeeld"
        >
          <ToggleButton value="kooptop">Kooptop</ToggleButton>
          <ToggleButton value="europowerbv">Europower</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={phone ? 'phone' : 'desktop'}
          onChange={(_, value) => value && setPhone(value === 'phone')}
          aria-label="Scherm in het voorbeeld"
        >
          <ToggleButton value="desktop">Computer</ToggleButton>
          <ToggleButton value="phone">Telefoon</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      <HomeMessagePreview value={values} shop={previewShop} phone={phone} />
    </Card>
  );

  return (
    <form onSubmit={handleSave} noValidate>
      <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" spacing={1.5} sx={{ mb: 3 }}>
        <IconButton
          type="button"
          onClick={() => router.push(paths.dashboard.homeMessage.root)}
          aria-label="Terug"
        >
          <Iconify icon="eva:arrow-ios-back-fill" sx={{ pointerEvents: 'none' }} />
        </IconButton>
        <Typography variant="h4" noWrap sx={{ minWidth: 0 }}>
          {current ? current.title : 'Nieuwe pop-up'}
        </Typography>
        <Label variant="soft" color={CAMPAIGN_STATUS[status].color}>
          {CAMPAIGN_STATUS[status].label}
        </Label>
        <LoadingButton type="submit" variant="contained" loading={saving} sx={{ ml: 'auto' }}>
          Opslaan
        </LoadingButton>
      </Stack>

      <Box
        sx={{
          gap: 3,
          display: 'grid',
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
        }}
      >
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          {renderKind}
          {renderContent}
          {renderButton}
          {renderPlanning}
        </Stack>
        {renderPreview}
      </Box>

      {galleryOpen && (
        <ImageGallery
          gallery={[]}
          onClose={() => setGalleryOpen(false)}
          onSelect={(names: string[]) => {
            set('image', names?.[0] || '');
            setGalleryOpen(false);
          }}
        />
      )}
    </form>
  );
}
