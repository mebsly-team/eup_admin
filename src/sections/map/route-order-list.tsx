import {
  Draggable,
  Droppable,
  DropResult,
  DragDropContext,
  ResponderProvided,
} from '@hello-pangea/dnd';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';

import { RouteStop, stripRouteNumber } from './visit-pins';

// ----------------------------------------------------------------------

type StopEvent = {
  id: string;
  title: string;
  start: number;
  end: number;
  location?: string;
};

type Props = {
  day: number;
  isToday: boolean;
  stops: RouteStop<StopEvent>[];
  /** The colour of the numbers on the pins of this day. */
  numberColor: string;
  saving: boolean;
  /** Ids of the stops that have a pin on the map. */
  onMap: Set<string>;
  onMove: (from: number, to: number) => void;
  onShowOnMap: (eventId: string) => void;
  onEditTime: (eventId: string) => void;
  onDelete: (eventId: string) => void;
  onPreviousDay: VoidFunction;
  onNextDay: VoidFunction;
  onToday: VoidFunction;
};

const time = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

// "Bredabaan 412, 2170 Merksem, België" -> "Merksem, Bredabaan 412": the town decides where a stop
// belongs in the route, and the panel is too narrow to show the whole address.
const place = (location?: string) => {
  const [street, town] = (location || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!town) return street || '';
  // "2170 Merksem", "4811 AA Breda", "B-2170 Merksem"
  const name = town.replace(/^(?:[A-Z]{1,2}-)?\d{4,5}(?:\s?[A-Z]{2})?\s+(?=\p{L})/u, '');
  return `${name}, ${street}`;
};

export default function RouteOrderList({
  day,
  isToday,
  stops,
  numberColor,
  saving,
  onMap,
  onMove,
  onShowOnMap,
  onEditTime,
  onDelete,
  onPreviousDay,
  onNextDay,
  onToday,
}: Props) {
  // Spoken by a screen reader while a stop is moved with the keyboard
  const handleDragEnd = ({ source, destination }: DropResult, { announce }: ResponderProvided) => {
    if (!destination || destination.index === source.index) {
      announce('De stop staat weer op zijn plaats.');
      return;
    }
    announce(`Stop verplaatst van plaats ${source.index + 1} naar plaats ${destination.index + 1}.`);
    onMove(source.index, destination.index);
  };

  const dayTitle = new Date(day).toLocaleDateString('nl-NL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <Box
      sx={{
        flexGrow: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        containerType: 'inline-size',
      }}
    >
      <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ gap: 0.5, px: 0.5 }}>
        <IconButton size="small" aria-label="Vorige dag" onClick={onPreviousDay}>
          <ChevronLeftIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" aria-label="Volgende dag" onClick={onNextDay}>
          <ChevronRightIcon fontSize="small" />
        </IconButton>
        <Typography
          variant="subtitle2"
          sx={{ flexGrow: 1, minWidth: 0, '&::first-letter': { textTransform: 'uppercase' } }}
        >
          {dayTitle}
        </Typography>
        <Button size="small" color="inherit" disabled={isToday} onClick={onToday}>
          Vandaag
        </Button>
      </Stack>

      <Typography variant="caption" sx={{ px: 1, pt: 0.5, color: 'text.secondary' }}>
        {stops.length > 1 && `${stops.length} stops · sleep om te verplaatsen`}
        {stops.length === 1 && '1 stop'}
      </Typography>

      <Box sx={{ height: 2, mt: 0.5 }}>{saving && <LinearProgress sx={{ height: 2 }} />}</Box>

      {stops.length === 0 ? (
        <Box sx={{ px: 1, py: 2 }}>
          <Typography variant="subtitle2">Nog geen bezoeken op deze dag</Typography>
          <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
            Open een pin op de kaart en kies ‘Plan bezoek’. Het bezoek komt achteraan en is daarna
            hier naar de juiste plek te slepen.
          </Typography>
        </Box>
      ) : (
        <DragDropContext
          dragHandleUsageInstructions="Druk op de spatiebalk om de stop op te pakken, verplaats hem met de pijltjestoetsen en zet hem neer met de spatiebalk. Escape annuleert."
          onDragStart={({ source }, { announce }) =>
            announce(`Stop op plaats ${source.index + 1} opgepakt.`)
          }
          onDragUpdate={({ destination }, { announce }) =>
            announce(
              destination
                ? `Plaats ${destination.index + 1} van ${stops.length}.`
                : 'Buiten de lijst.'
            )
          }
          onDragEnd={handleDragEnd}
        >
          <Droppable droppableId="route">
            {(droppable) => (
              <Box
                ref={droppable.innerRef}
                {...droppable.droppableProps}
                component="ol"
                sx={{
                  m: 0,
                  p: 0,
                  listStyle: 'none',
                  flexGrow: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  scrollbarWidth: 'thin',
                  scrollbarColor: (theme) => `${theme.palette.divider} transparent`,
                }}
              >
                {stops.map(({ event, label }, index) => {
                  const hasPin = onMap.has(event.id);
                  const where = place(event.location);

                  return (
                    <Draggable
                      key={event.id}
                      draggableId={event.id}
                      index={index}
                      isDragDisabled={saving}
                      // The whole row is the handle: a drag may also start on the time or the bin
                      disableInteractiveElementBlocking
                    >
                      {(draggable, snapshot) => (
                        <Box
                          component="li"
                          ref={draggable.innerRef}
                          {...draggable.draggableProps}
                          {...draggable.dragHandleProps}
                          onClick={hasPin ? () => onShowOnMap(event.id) : undefined}
                          onKeyDown={(keyEvent: React.KeyboardEvent<HTMLElement>) => {
                            // Space lifts the stop (the drag library listens for it); Enter is free
                            const onRow = keyEvent.target === keyEvent.currentTarget;
                            if (keyEvent.key === 'Enter' && onRow && hasPin) onShowOnMap(event.id);
                          }}
                          title={hasPin ? 'Toon op de kaart' : undefined}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.75,
                            py: 0.75,
                            pl: 0.25,
                            pr: 0.5,
                            borderBottom: '1px solid',
                            borderColor: 'divider',
                            bgcolor: 'background.paper',
                            cursor: saving ? 'progress' : 'grab',
                            userSelect: 'none',
                            '&:hover': { bgcolor: 'action.hover' },
                            '&:focus-visible': {
                              outline: '2px solid',
                              outlineColor: 'primary.main',
                              outlineOffset: -2,
                            },
                            // The bin stays out of the way of a drag until the row is in use.
                            // A touch screen has no hover, so there it is always shown.
                            '& .route-stop-delete': { opacity: 0, transition: 'opacity 120ms ease-out' },
                            '&:hover .route-stop-delete, &:focus-visible .route-stop-delete, & .route-stop-delete:focus-visible':
                              { opacity: 1 },
                            '@media (hover: none)': { '& .route-stop-delete': { opacity: 1, p: 1 } },
                            ...(snapshot.isDragging && {
                              borderColor: 'transparent',
                              borderRadius: 1,
                              boxShadow: (theme) => theme.customShadows.z16,
                              cursor: 'grabbing',
                              '&:hover': { bgcolor: 'background.paper' },
                              '& .route-stop-delete': { visibility: 'hidden' },
                            }),
                          }}
                        >
                          <DragIndicatorIcon
                            aria-hidden
                            sx={{ flexShrink: 0, fontSize: 18, color: 'text.disabled' }}
                          />

                          <Box
                            sx={{
                              flexShrink: 0,
                              width: 26,
                              height: 26,
                              borderRadius: '50%',
                              display: 'grid',
                              placeItems: 'center',
                              bgcolor: numberColor,
                              color: (theme) => theme.palette.getContrastText(numberColor),
                              fontSize: 12,
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {label}
                          </Box>

                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography
                              variant="subtitle2"
                              sx={{
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                overflowWrap: 'anywhere',
                                lineHeight: 1.3,
                              }}
                            >
                              {stripRouteNumber(event.title)}
                            </Typography>
                            <Typography
                              variant="caption"
                              noWrap
                              title={event.location || undefined}
                              sx={{ display: 'block', color: 'text.secondary' }}
                            >
                              <Tooltip title="Tijd wijzigen" enterDelay={600}>
                                <Box
                                  component="button"
                                  type="button"
                                  aria-label={`Tijd wijzigen: ${time(event.start)} tot ${time(event.end)}`}
                                  onClick={(clickEvent: React.MouseEvent) => {
                                    clickEvent.stopPropagation();
                                    onEditTime(event.id);
                                  }}
                                  sx={{
                                    p: 0,
                                    border: 0,
                                    bgcolor: 'transparent',
                                    font: 'inherit',
                                    color: 'text.primary',
                                    fontVariantNumeric: 'tabular-nums',
                                    cursor: 'pointer',
                                    borderRadius: 0.5,
                                    '&:hover': { textDecoration: 'underline' },
                                    '&:focus-visible': {
                                      outline: '2px solid',
                                      outlineColor: 'primary.main',
                                      outlineOffset: 1,
                                    },
                                  }}
                                >
                                  {time(event.start)}
                                  <Box
                                    component="span"
                                    sx={{ '@container (max-width: 279px)': { display: 'none' } }}
                                  >
                                    –{time(event.end)}
                                  </Box>
                                </Box>
                              </Tooltip>
                              {where && ` · ${where}`}
                            </Typography>
                          </Box>

                          <Tooltip title="Bezoek verwijderen" enterDelay={600}>
                            <IconButton
                              size="small"
                              className="route-stop-delete"
                              aria-label={`${stripRouteNumber(event.title)} verwijderen`}
                              onClick={(clickEvent) => {
                                clickEvent.stopPropagation();
                                onDelete(event.id);
                              }}
                              sx={{ flexShrink: 0, color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                            >
                              <DeleteOutlineIcon sx={{ fontSize: 18 }} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      )}
                    </Draggable>
                  );
                })}
                {droppable.placeholder}
              </Box>
            )}
          </Droppable>
        </DragDropContext>
      )}
    </Box>
  );
}
