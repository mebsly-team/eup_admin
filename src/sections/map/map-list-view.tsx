import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap, Circle, CircleMarker, Pane } from "react-leaflet";
import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import axiosInstance from "src/utils/axios";
import Calendar from '@fullcalendar/react';
import listPlugin from '@fullcalendar/list';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Tooltip from "@mui/material/Tooltip";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import { MobileDateTimePicker } from '@mui/x-date-pickers/MobileDateTimePicker';
import { Map as LeafletMap, Icon, divIcon } from 'leaflet';
import { useSnackbar } from 'src/components/snackbar';
import { StyledCalendar } from 'src/sections/calendar/styles';
import { fTimestamp } from 'src/utils/format-time';
import { CALENDAR_COLOR_OPTIONS } from 'src/_mock/_calendar';
import { createEvent, updateEvent, deleteEvent } from 'src/api/calendar';
import { calendarErrorMessage, withCalendarToken } from 'src/services/google-calendar';
import GoogleCalendarAuth from 'src/components/google-calendar/GoogleCalendarAuth';
import { MAP_USER_COLORS } from 'src/constants/colors';
import Iconify from 'src/components/iconify';
import { useRouter } from 'src/routes/hooks';
import { paths } from 'src/routes/paths';

import RouteOrderList from './route-order-list';
import {
  addDays,
  pinKey,
  dayRoute,
  visitAge,
  RouteChange,
  buildVisitLog,
  findVisitSlot,
  moveRouteStop,
  applyRouteChanges,
  matchVisitsToPins,
  revertRouteChanges,
} from './visit-pins';

interface Address {
  id: string;
  street_name: string;
  house_number: string;
  house_suffix?: string;
  city: string;
  zip_code: string;
  country: string;
  latitude: number;
  longitude: number;
  is_delivery_address?: boolean;
  branch?: string;
  type?: string;
  contact_person_branch?: string;
  phone_number?: string;
  mobile_number?: string;
  mobile_phone?: string;
  days_closed?: string;
  days_no_delivery?: string;
}

interface User {
  id: string;
  email?: string;
  first_name: string;
  last_name: string;
  business_name?: string;
  addresses: Address[];
  color?: string;
  customer_color?: string;
  branch?: string;
  type?: string;
  contact_person_branch?: string;
  phone_number?: string;
  mobile_number?: string;
  mobile_phone?: string;
  days_closed?: string;
  days_no_delivery?: string;
  unpaid_orders_count?: number;
  unpaid_orders_total?: number;
  unpaid_invoices_count?: number;
  unpaid_invoices_total?: number;
}

interface SelectedUser {
  id: string;
  name: string;
  address: string;
  fullAddress: string;
}

interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start: number;
  end: number;
  color: string;
  allDay: boolean;
  eventType?: string;
  userId?: string;
  location?: string;
}

interface TimeChangeDialogState {
  open: boolean;
  eventId: string | null;
  start: Date | null;
  end: Date | null;
}

interface PlanningAddress {
  id?: number | null;
  street_name?: string;
  house_number?: string;
  house_suffix?: string;
  zip_code?: string;
  city?: string;
  country?: string;
  phone_number?: string;
  business_name?: string;
  first_name?: string;
  last_name?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface PlanningOrder {
  id: number;
  ordered_date: string;
  status: string;
  is_paid: boolean;
  total: string | number;
  source_host?: string | null;
  extra_note?: string | null;
  snelstart_order_number?: string | null;
  user: {
    id: number;
    email?: string;
    first_name?: string;
    last_name?: string;
    business_name?: string;
    phone_number?: string;
    mobile_number?: string;
    mobile_phone?: string;
    customer_color?: string;
    type?: string;
  };
  address: PlanningAddress;
  address_source: 'shipping' | 'user' | 'none';
  has_coordinates: boolean;
}

const PLANNING_MARKER_COLOR = '#D32F2F';

// The number on a pin without a colour of its own day (today, or further away than ten days).
const DEFAULT_LABEL_COLOR = '#1111FF';

type PanelView = 'calendar' | 'route';
const PANEL_VIEW_KEY = 'map-panel-view';

const storedPanelView = (): PanelView => {
  try {
    return localStorage.getItem(PANEL_VIEW_KEY) === 'route' ? 'route' : 'calendar';
  } catch (error) {
    return 'calendar';
  }
};

const EVENTS_REFRESH_INTERVAL_MS = 30 * 1000;
const ROUTE_RETRY_DELAY_MS = 1000;
const EVENTS_DAYS_BACK = 30;
const EVENTS_DAYS_AHEAD = 60;
// How far back the calendar is read to find a customer's last visit
const VISIT_HISTORY_DAYS = 365;
const VISIT_HISTORY_RETRY_MS = 60 * 1000;

const GOOGLE_CALENDAR_ID = import.meta.env.VITE_GOOGLE_CALENDAR_ID || 'm.sahin@europowerbv.nl';

const USER_TYPES = [
  { value: "all", label: "Alle" },
  { value: "special", label: "Speciaal" },
  { value: "wholesaler", label: "Groothandel" },
  { value: "supermarket", label: "Supermarkt" },
  { value: "standard_business", label: "Standaard Zakelijk" },
  { value: "particular", label: "Particulier" },
  // { value: "admin", label: "Beheerder" },
] as const;

const MARKER_COLORS = [
  { value: "all", label: "Alle", color: "all" },
  ...MAP_USER_COLORS.map(color => ({
    value: color.value,
    label: color.labelNL,
    color: color.color
  }))
];

const DAY_LABEL_COLORS: Record<number, string> = {
  [-10]: '#8B4513', // saddle brown
  [-9]: '#2F4F4F',  // dark slate gray
  [-8]: '#800080',  // purple
  [-7]: '#FF6347',  // tomato
  [-6]: '#20B2AA',  // light sea green
  [-5]: '#1F77B4', // blue
  [-4]: '#FF7F0E', // orange
  [-3]: '#2CA02C', // green
  [-2]: '#D62728', // red
  [-1]: '#6A3D9A', // purple
  [1]: '#007B83',  // teal
  [2]: '#6B4C3B',  // brown
  [3]: '#E377C2',  // pink
  [4]: '#4D4D4D',  // dark gray
  [5]: '#556B2F',  // olive
  [6]: '#FF1493',  // deep pink
  [7]: '#00CED1',  // dark turquoise
  [8]: '#FFD700',  // gold
  [9]: '#ADFF2F',  // green yellow
  [10]: '#FF69B4', // hot pink
};

const createCustomIcon = (color: string, label?: string | number, labelBgColor?: string) => new Icon({
  iconUrl: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 40" width="36" height="40">
      <path fill="${color}" stroke="#fff" stroke-width="2" d="M18 2 C11.373 2 6 7.373 6 14 C6 20.627 18 38 18 38 C18 38 30 20.627 30 14 C30 7.373 24.627 2 18 2 z"/>
      ${label ? `<circle fill="${labelBgColor || DEFAULT_LABEL_COLOR}" cx="18" cy="14" r="8"/>` : ''}
      ${label ? `<text x="18" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${String(label)}</text>` : ''}
    </svg>
  `),
  iconSize: [36, 40],
  iconAnchor: [18, 40],
  popupAnchor: [0, -40]
});

const readCalendarEvents = async (from: number, until: number) => {
  // Google sends 250 events unless told otherwise, oldest first: the coming days fall off.
  const items: any[] = [];
  let pageToken: string | undefined;
  do {
    const currentPage = pageToken;
    // eslint-disable-next-line no-await-in-loop
    const response: any = await withCalendarToken(() =>
      window.gapi.client.calendar.events.list({
        calendarId: GOOGLE_CALENDAR_ID,
        timeMin: new Date(from).toISOString(),
        timeMax: new Date(until).toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 2500,
        ...(currentPage ? { pageToken: currentPage } : {}),
      })
    );
    items.push(...(response.result.items || []));
    pageToken = response.result.nextPageToken;
  } while (pageToken);

  return items.map((event: any): CalendarEvent => {
    const startTime = event.start.dateTime || event.start.date;
    const endTime = event.end.dateTime || event.end.date;

    return {
      id: event.id,
      title: event.summary || 'Untitled Event',
      description: event.description || '',
      start: new Date(startTime).getTime(),
      end: new Date(endTime).getTime(),
      color: event.colorId ? CALENDAR_COLOR_OPTIONS[parseInt(event.colorId) % CALENDAR_COLOR_OPTIONS.length] : CALENDAR_COLOR_OPTIONS[0],
      allDay: !event.start.dateTime,
      eventType: event.eventType,
      userId: event.extendedProperties?.private?.userId,
      location: event.location || '',
    };
  });
};

// "Laatste bezoek: do 12 nov 2026 · 5 weken geleden"
const LastVisit = ({
  label,
  visit,
  now,
  historyRead,
}: {
  label: string;
  visit?: { start: number };
  now: number;
  /** Whether the whole year has been read: until then "none" is not known yet. */
  historyRead: boolean;
}) => (
  <Box component="div" sx={{ display: 'flex', alignItems: 'flex-start' }}>
    <Iconify icon="solar:history-bold" width={14} sx={{ mr: 0.5, mt: '3px', flexShrink: 0 }} />
    {/* The popup on the map is narrow: there "how long ago" goes to a line of its own, as a whole */}
    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 0.75 }}>
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        {label}:{' '}
        {visit && (
          <strong>
            {new Date(visit.start).toLocaleDateString('nl-NL', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </strong>
        )}
        {!visit && (historyRead ? 'geen in 12 maanden' : 'laden…')}
      </Box>
      {visit && (
        <Box component="span" sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
          {visitAge(visit.start, now)}
        </Box>
      )}
    </Box>
  </Box>
);

// Separate component to handle map initialization
const MapInitializer = ({ onMapReady }: { onMapReady: (map: LeafletMap) => void }) => {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  return null;
};

const Map = () => {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [olderEvents, setOlderEvents] = useState<CalendarEvent[] | null>(null);
  const [visibleRange, setVisibleRange] = useState<{ start: number; end: number } | null>(null);
  const [mapCenter, setMapCenter] = useState({ lat: 51.6978, lng: 5.3037 });
  const [zoom, setZoom] = useState(8);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedUserTypes, setSelectedUserTypes] = useState<string[]>(
    USER_TYPES
      .filter(type => type.value !== "particular" && type.value !== "all")
      .map(type => type.value)
  );
  const [selectedColors, setSelectedColors] = useState<string[]>(["#33CC33"]);
  const [isAllColorsSelected, setIsAllColorsSelected] = useState(false);
  const [colorCounts, setColorCounts] = useState<Record<string, number>>({});
  const [filters, setFilters] = useState({
    is_delivery_address: true
  });
  const [noOrderSince, setNoOrderSince] = useState<string>("");
  const [isPlanningMode, setIsPlanningMode] = useState(false);
  const [planningOrders, setPlanningOrders] = useState<PlanningOrder[]>([]);
  const [planningLoading, setPlanningLoading] = useState(false);
  const [planningCount, setPlanningCount] = useState<number | null>(null);
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [currentAccuracy, setCurrentAccuracy] = useState<number | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const fetchTimeoutRef = useRef<NodeJS.Timeout>();
  const calendarRef = useRef<Calendar>(null);
  const lastEventsFetchRef = useRef(0);
  const { enqueueSnackbar, closeSnackbar } = useSnackbar();

  // The left panel shows the day as a calendar or as the route: the stops in order.
  const [panelView, setPanelView] = useState<PanelView>(storedPanelView);
  const [selectedDay, setSelectedDay] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [routeSaving, setRouteSaving] = useState(false);
  const routeSavingRef = useRef(false);
  const undoSnackbarRef = useRef<string | number | null>(null);

  // Add new state for time change dialog
  const [timeChangeDialog, setTimeChangeDialog] = useState<TimeChangeDialogState>({
    open: false,
    eventId: null,
    start: null,
    end: null,
  });

  const todayStart = new Date().setHours(0, 0, 0, 0);

  // The weeks around today, and on top of that whatever the calendar has on screen.
  const eventsFrom = Math.min(addDays(todayStart, -EVENTS_DAYS_BACK), visibleRange?.start ?? Infinity);
  const eventsUntil = Math.max(addDays(todayStart, EVENTS_DAYS_AHEAD), visibleRange?.end ?? -Infinity);

  // Fetch events from Google Calendar
  const fetchEvents = useCallback(async () => {
    const startedAt = Date.now();
    lastEventsFetchRef.current = startedAt;
    try {
      const googleEvents = await readCalendarEvents(eventsFrom, eventsUntil);

      // Clicking through the calendar starts several reads: only the last one counts.
      // While a new order is being written, Google still has part of the old one.
      if (lastEventsFetchRef.current !== startedAt || routeSavingRef.current) return;

      setEvents((previous) =>
        JSON.stringify(previous) === JSON.stringify(googleEvents) ? previous : googleEvents
      );
    } catch (error) {
      console.error('Error fetching events:', error);
      enqueueSnackbar(
        `Afspraken konden niet worden geladen: ${calendarErrorMessage(error, 'onbekende fout')}`,
        { variant: 'error' }
      );
    }
  }, [enqueueSnackbar, eventsFrom, eventsUntil]);

  // The Google Calendar API is set up by GoogleCalendarAuth, wait for it.
  // Runs again when the calendar goes beyond the dates that have been read.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const initAndFetch = () => {
      if (window.gapi?.client?.calendar) {
        fetchEvents();
      } else {
        timer = setTimeout(initAndFetch, 1000);
      }
    };
    initAndFetch();
    return () => clearTimeout(timer);
  }, [fetchEvents]);

  // The planning is also edited in Google Calendar itself, while this tab stays open for hours
  useEffect(() => {
    const refresh = () => {
      const isDue = Date.now() - lastEventsFetchRef.current > EVENTS_REFRESH_INTERVAL_MS;
      if (document.visibilityState === 'visible' && isDue && window.gapi?.client?.calendar) {
        fetchEvents();
      }
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [fetchEvents]);

  const pinVisits = useMemo(
    () => matchVisitsToPins(events, users, { today: todayStart, visibleRange }),
    [events, users, todayStart, visibleRange]
  );

  // The year before the calendar's own weeks, only to know when a customer was last visited.
  // Read once: appointments that far back hardly change.
  const historyFrom = addDays(todayStart, -VISIT_HISTORY_DAYS);
  const historyUntil = addDays(todayStart, -EVENTS_DAYS_BACK);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      if (!window.gapi?.client?.calendar) {
        timer = setTimeout(read, 1000);
        return;
      }
      try {
        const older = await readCalendarEvents(historyFrom, historyUntil);
        if (!stopped) setOlderEvents(older);
      } catch (error) {
        // The calendar itself reports that Google cannot be reached; this only tries again.
        console.error('Error fetching earlier visits:', error);
        if (!stopped) timer = setTimeout(read, VISIT_HISTORY_RETRY_MS);
      }
    };
    read();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [historyFrom, historyUntil]);

  const visitLog = useMemo(
    () => buildVisitLog(olderEvents ? [...olderEvents, ...events] : events, users),
    [olderEvents, events, users]
  );

  // Fetch color counts on mount
  useEffect(() => {
    const fetchColorCounts = async () => {
      try {
        const response = await axiosInstance.get('/get-color-counts/');
        setColorCounts(response.data);
      } catch (error) {
        console.error('Error fetching color counts:', error);
      }
    };
    fetchColorCounts();
  }, []);

  const fetchAddresses = useCallback(async () => {
    setIsLoading(true);
    const apiUrl = `/get-map-data/`;
    try {
      const response = await axiosInstance.get(apiUrl, {
        params: {
          ne_lat: 90,
          ne_lng: 180,
          sw_lat: -90,
          sw_lng: -180,
          is_delivery_address: filters.is_delivery_address,
          ...(selectedUserTypes[0] !== "all" && { user_types: selectedUserTypes.join(',') }),
          ...(!isAllColorsSelected && { customer_colors: selectedColors.join(',') }),
          ...(noOrderSince !== "" && { no_order_since_days: noOrderSince })
        },
      });
      const uniqueUsers = response.data.reduce((acc: User[], user: User) => {
        const existingUser = acc.find(u => u.id === user.id);
        if (!existingUser) {
          const uniqueAddresses = user.addresses.reduce((addrAcc: Address[], address: Address) => {
            const existingAddress = addrAcc.find(a => a.id === address.id);
            if (!existingAddress) {
              addrAcc.push(address);
            }
            return addrAcc;
          }, []);

          acc.push({
            ...user,
            addresses: uniqueAddresses
          });
        } else {
          const allAddresses = [...existingUser.addresses, ...user.addresses];
          const uniqueAddresses = allAddresses.reduce((addrAcc: Address[], address: Address) => {
            const existingAddress = addrAcc.find(a => a.id === address.id);
            if (!existingAddress) {
              addrAcc.push(address);
            }
            return addrAcc;
          }, []);

          existingUser.addresses = uniqueAddresses;
        }
        return acc;
      }, []);

      console.log('Original users:', response.data.length);
      console.log('Unique users:', uniqueUsers.length);
      console.log('Sample user addresses:', uniqueUsers[0]?.addresses?.length);

      setUsers(uniqueUsers);
    } catch (error) {
      console.error("Error fetching map data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [filters, selectedUserTypes, selectedColors, isAllColorsSelected, noOrderSince]);

  const fetchPlanningOrders = useCallback(async (fitToBounds = false) => {
    setPlanningLoading(true);
    try {
      const response = await axiosInstance.get('/orders/map-planning/');
      const orders: PlanningOrder[] = Array.isArray(response.data) ? response.data : [];
      setPlanningOrders(orders);
      setPlanningCount(orders.length);

      const withCoords = orders.filter(o => o.has_coordinates);
      const withoutCoords = orders.length - withCoords.length;
      if (withoutCoords > 0) {
        enqueueSnackbar(
          `${withoutCoords} planning order(s) zonder coördinaten worden niet op de kaart getoond`,
          { variant: 'warning' }
        );
      }

      if (fitToBounds && withCoords.length && mapRef.current) {
        const bounds = withCoords.map(o => [o.address.latitude as number, o.address.longitude as number] as [number, number]);
        if (bounds.length === 1) {
          mapRef.current.flyTo(bounds[0], 13);
        } else {
          mapRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 13 });
        }
      }
    } catch (error) {
      console.error('Error fetching planning orders:', error);
      enqueueSnackbar('Planning orders konden niet worden geladen', { variant: 'error' });
    } finally {
      setPlanningLoading(false);
    }
  }, [enqueueSnackbar]);

  const handleRemoveFromPlanning = async (order: PlanningOrder) => {
    try {
      await axiosInstance.patch(`/orders/${order.id}/`, { is_on_map_planning: false });
      setPlanningOrders(prev => prev.filter(o => o.id !== order.id));
      setPlanningCount(prev => (prev === null ? prev : Math.max(0, prev - 1)));
      mapRef.current?.closePopup();
      enqueueSnackbar(`Order ${order.id} verwijderd uit planning`, { variant: 'success' });
    } catch (error) {
      console.error('Error removing order from planning:', error);
      enqueueSnackbar(`Order ${order.id} kon niet uit de planning worden verwijderd`, { variant: 'error' });
    }
  };

  const handleTogglePlanningMode = () => {
    setIsPlanningMode(prev => !prev);
  };

  useEffect(() => {
    if (isPlanningMode) {
      fetchPlanningOrders(true);
    }
  }, [isPlanningMode, fetchPlanningOrders]);

  // Load the planning count once so the toggle shows how many orders are planned
  useEffect(() => {
    const loadCount = async () => {
      try {
        const response = await axiosInstance.get('/orders/map-planning/');
        setPlanningCount(Array.isArray(response.data) ? response.data.length : 0);
      } catch (error) {
        console.error('Error fetching planning count:', error);
      }
    };
    loadCount();
  }, []);

  const handleUserTypeChange = (event: React.MouseEvent<HTMLElement>, newUserTypes: string[]) => {
    if (newUserTypes.includes("all")) {
      // If "all" is being selected, select only "all"
      if (!selectedUserTypes.includes("all")) {
        setSelectedUserTypes(["all"]);
      } else {
        // If "all" is being deselected, default to "wholesaler"
        setSelectedUserTypes(["wholesaler"]);
      }
    } else {
      // Handle regular multiple selection
      setSelectedUserTypes(newUserTypes.length ? newUserTypes : ["wholesaler"]);
    }
  };

  const handleColorButtonClick = (colorValue: string) => {
    if (colorValue === "all") {
      setIsAllColorsSelected(true);
      setSelectedColors(["all"]);
    } else {
      if (isAllColorsSelected) {
        // Transition from "all" to this specific color
        setIsAllColorsSelected(false);
        setSelectedColors([colorValue]);
      } else {
        // Toggle this color in the current selection
        const newColors = selectedColors.includes(colorValue)
          ? selectedColors.filter(c => c !== colorValue)
          : [...selectedColors, colorValue];

        if (newColors.length === 0) {
          setSelectedColors(["#33CC33"]);
        } else {
          setSelectedColors(newColors);
        }
      }
    }
  };

  const debouncedFetch = useCallback(() => {
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }
    fetchTimeoutRef.current = setTimeout(() => {
      fetchAddresses();
    }, 300);
  }, [fetchAddresses]);

  const MapEventHandler = () => {
    const map = useMapEvents({
      click: (e) => {
        console.log('Map clicked at:', e.latlng);
      },
      zoom: (e) => {
        console.log('Map zoom:', e);
      }
    });

    // Only prevent browser zoom gestures, not all touch events
    useEffect(() => {
      const mapContainer = map.getContainer();

      const preventBrowserZoom = (e: any) => {
        // Only prevent pinch-to-zoom gestures, allow other touches
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
        }
      };

      // Only prevent multi-touch gestures that cause browser zoom
      mapContainer.addEventListener('touchstart', preventBrowserZoom, { passive: false });
      mapContainer.addEventListener('touchmove', preventBrowserZoom, { passive: false });

      return () => {
        mapContainer.removeEventListener('touchstart', preventBrowserZoom);
        mapContainer.removeEventListener('touchmove', preventBrowserZoom);
      };
    }, [map]);

    return null;
  };

  const handleMapReady = useCallback((map: LeafletMap) => {
    console.log('Map ready, container:', map.getContainer());
    console.log('Map container touch-action:', getComputedStyle(map.getContainer()).touchAction);
    console.log('Map container pointer-events:', getComputedStyle(map.getContainer()).pointerEvents);

    mapRef.current = map;

    const urlParams = new URLSearchParams(window.location.search);
    const latParam = urlParams.get('lat');
    const lngParam = urlParams.get('lng');
    if (latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (!isNaN(lat) && !isNaN(lng)) {
        map.flyTo([lat, lng], 15);
      }
    }

    debouncedFetch();

    // Debug: check if markers are interactive
    setTimeout(() => {
      const markers = document.querySelectorAll('.leaflet-marker-icon');
      console.log('Found markers:', markers.length);
      markers.forEach((marker, i) => {
        const style = getComputedStyle(marker);
        console.log(`Marker ${i} touch-action:`, style.touchAction);
        console.log(`Marker ${i} pointer-events:`, style.pointerEvents);
      });

      const zoomControls = document.querySelectorAll('.leaflet-control-zoom a');
      console.log('Found zoom controls:', zoomControls.length);
      zoomControls.forEach((control, i) => {
        const style = getComputedStyle(control);
        console.log(`Zoom control ${i} touch-action:`, style.touchAction);
        console.log(`Zoom control ${i} pointer-events:`, style.pointerEvents);
      });
    }, 1000);
  }, [debouncedFetch]);

  useEffect(() => {
    debouncedFetch();
  }, [filters, selectedUserTypes, selectedColors, isAllColorsSelected, noOrderSince, debouncedFetch]);


  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, []);

  const handleMapMove = (e: { target: LeafletMap }) => {
    setMapCenter({
      lat: e.target.getCenter().lat,
      lng: e.target.getCenter().lng,
    });
    setZoom(e.target.getZoom());
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const latParam = urlParams.get('lat');
    const lngParam = urlParams.get('lng');
    if (latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (!isNaN(lat) && !isNaN(lng)) {
        setMapCenter({ lat, lng });
        setZoom(15);
        if (mapRef.current) {
          mapRef.current.flyTo([lat, lng], 15);
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setCurrentPosition({ lat: latitude, lng: longitude });
        if (typeof accuracy === 'number') setCurrentAccuracy(accuracy);
      },
      () => { },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  const centerOnCurrentLocation = () => {
    if (currentPosition && mapRef.current) {
      mapRef.current.flyTo([currentPosition.lat, currentPosition.lng], Math.max(15, mapRef.current.getZoom()));
    }
  };

  const handleAddToCalendar = async (user: User, address: Address) => {
    try {
      // Get the current active date from the calendar
      const calendarApi = calendarRef.current?.getApi();
      if (!calendarApi) {
        throw new Error('Kalender niet beschikbaar');
      }

      // Get the currently selected date from the calendar view
      const selectedDate = calendarApi.getDate();

      if (!window.gapi?.client?.calendar) {
        throw new Error('Google Agenda API niet geïnitialiseerd');
      }

      // Ask Google about this day first: its appointments may not have been read yet, and the visit
      // would land on top of them. A visit planned a moment ago is in memory, so that stays included.
      const selectedDay = new Date(selectedDate).setHours(0, 0, 0, 0);
      const dayEvents = await readCalendarEvents(selectedDay, addDays(selectedDay, 1));

      const bezoekDuur = 30 * 60 * 1000; // 30 minuten in milliseconden
      const bezoekStart = findVisitSlot([...events, ...dayEvents], selectedDate, bezoekDuur);
      if (bezoekStart === null) {
        enqueueSnackbar('Deze dag is vol: geen vrij half uur tussen 08:00 en 20:00', { variant: 'warning' });
        return;
      }
      const bezoekEind = bezoekStart + bezoekDuur;

      // First create the event in Google Calendar
      const phoneNumber = user.phone_number || user.mobile_number || user.mobile_phone;
      const phoneInfo = phoneNumber ? `\nTelefoon: ${phoneNumber}` : '';

      const eventData = {
        summary: user.first_name || user.last_name
          ? `${user.first_name} ${user.last_name} ${user.business_name ? `- ${user.business_name}` : ''}`.trim()
          : user.business_name || 'Onbekende klant',
        description: `Bezoek aan ${address.street_name || ""} ${address.house_number || ""}, ${address.city} ${address.zip_code}, ${address.country}${phoneInfo}`,
        location: `${address.street_name || ""} ${address.house_number || ""}, ${address.zip_code} ${address.city}, ${address.country}`,
        start: {
          dateTime: new Date(bezoekStart).toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: new Date(bezoekEind).toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        colorId: '1',
        extendedProperties: {
          private: {
            userId: String(user.id),
          },
        },
      };

      console.log('Agenda-afspraak maken:', eventData);

      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.insert({
          calendarId: GOOGLE_CALENDAR_ID,
          resource: eventData,
        })
      );

      if (response.status !== 200) {
        throw new Error('Kan geen afspraak maken in Google Agenda');
      }

      // After successful creation in Google Calendar, update local state
      const newEvent: CalendarEvent = {
        id: response.result.id,
        title: eventData.summary,
        description: eventData.description,
        start: bezoekStart,
        end: bezoekEind,
        color: CALENDAR_COLOR_OPTIONS[0],
        allDay: false,
        userId: String(user.id),
        location: eventData.location,
      };

      setEvents(prevEvents => [...prevEvents, newEvent]);

      // Format date and time for the success message
      const startDate = new Date(bezoekStart);
      const formattedDate = startDate.toLocaleDateString('nl-NL', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const formattedTime = startDate.toLocaleTimeString('nl-NL', {
        hour: '2-digit',
        minute: '2-digit'
      });

      enqueueSnackbar(
        `Bezoek gepland voor ${formattedDate} om ${formattedTime}!`,
        { variant: 'success' }
      );
    } catch (error) {
      console.error('Fout bij het plannen van bezoek:', error);
      enqueueSnackbar(
        `Bezoek kon niet worden gepland: ${calendarErrorMessage(error, 'onbekende fout')}`,
        { variant: 'error' }
      );
    }
  };

  const routeStops = useMemo(() => dayRoute(events, selectedDay), [events, selectedDay]);

  // Where the stops of the list are on the map
  const stopPlaces = useMemo(() => {
    const places = new globalThis.Map<string, [number, number]>();
    users.forEach((user) => {
      user.addresses.forEach((address) => {
        const visit = pinVisits.get(pinKey(user.id, address.id));
        if (visit && !places.has(visit.event.id)) {
          places.set(visit.event.id, [Number(address.latitude), Number(address.longitude)]);
        }
      });
    });
    return places;
  }, [users, pinVisits]);

  const stopsOnMap = useMemo(() => new Set(stopPlaces.keys()), [stopPlaces]);

  const handleShowStopOnMap = (eventId: string) => {
    const place = stopPlaces.get(eventId);
    if (place && mapRef.current) {
      mapRef.current.flyTo(place, Math.max(14, mapRef.current.getZoom()));
    }
  };

  const handlePanelViewChange = (_event: React.MouseEvent<HTMLElement>, view: PanelView | null) => {
    if (!view || view === panelView) return;
    const calendarApi = calendarRef.current?.getApi();
    // The route is the route of one day
    if (view === 'route' && calendarApi && calendarApi.view.type !== 'timeGridDay') {
      calendarApi.changeView('timeGridDay');
    }
    setPanelView(view);
    try {
      localStorage.setItem(PANEL_VIEW_KEY, view);
    } catch (error) {
      // The choice is only a convenience
    }
  };

  // The calendar was laid out while it was hidden
  useEffect(() => {
    if (panelView !== 'calendar') return undefined;
    const frame = requestAnimationFrame(() => calendarRef.current?.getApi().updateSize());
    return () => cancelAnimationFrame(frame);
  }, [panelView]);

  const writeRouteChange = async (change: RouteChange) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const resource = {
      ...(change.title !== undefined && { summary: change.title }),
      ...(change.start !== undefined &&
        change.end !== undefined && {
          start: { dateTime: new Date(change.start).toISOString(), timeZone },
          end: { dateTime: new Date(change.end).toISOString(), timeZone },
        }),
    };
    const patch = async () => {
      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.patch({
          calendarId: GOOGLE_CALENDAR_ID,
          eventId: change.id,
          resource,
        })
      );
      if (response.status !== 200) {
        throw new Error('Google Agenda heeft de wijziging niet opgeslagen');
      }
    };
    try {
      await patch();
    } catch (error) {
      // Google sometimes refuses a change that it takes a moment later
      await new Promise((resolve) => setTimeout(resolve, ROUTE_RETRY_DELAY_MS));
      await patch();
    }
  };

  // `revert` holds the same stops as they are now. With `offerUndo` the message that the order
  // was saved gets a button that writes them back.
  const saveRouteChanges = async (changes: RouteChange[], revert: RouteChange[], offerUndo: boolean) => {
    if (routeSavingRef.current || !changes.length) return;

    if (undoSnackbarRef.current !== null) {
      closeSnackbar(undoSnackbarRef.current);
      undoSnackbarRef.current = null;
    }
    if (!window.gapi?.client?.calendar) {
      enqueueSnackbar('Google Agenda is niet verbonden', { variant: 'error' });
      return;
    }

    routeSavingRef.current = true;
    setRouteSaving(true);
    // The list shows the new order at once; Google gets it stop by stop, because it refuses a
    // burst of changes to one calendar.
    setEvents((previous) => applyRouteChanges(previous, changes));

    const written: string[] = [];
    let failed = false;
    try {
      for (let i = 0; i < changes.length; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await writeRouteChange(changes[i]);
        written.push(changes[i].id);
      }

      if (offerUndo) {
        undoSnackbarRef.current = enqueueSnackbar('Volgorde aangepast', {
          variant: 'success',
          autoHideDuration: 8000,
          action: (snackbarId) => (
            <Button
              size="small"
              color="inherit"
              onClick={() => {
                closeSnackbar(snackbarId);
                undoSnackbarRef.current = null;
                saveRouteChanges(revert, changes, false);
              }}
            >
              Ongedaan maken
            </Button>
          ),
        });
      } else {
        enqueueSnackbar('Vorige volgorde hersteld', { variant: 'success' });
      }
    } catch (error) {
      failed = true;
      console.error('Error saving route order:', error);
      enqueueSnackbar(
        `Volgorde kon niet worden opgeslagen: ${calendarErrorMessage(error, 'onbekende fout')}`,
        { variant: 'error' }
      );

      // Half a new order is worse than the old one: two stops would share a time and a number.
      const writtenBack = revert.filter((change) => written.includes(change.id)).reverse();
      for (let i = 0; i < writtenBack.length; i += 1) {
        try {
          // eslint-disable-next-line no-await-in-loop
          await writeRouteChange(writtenBack[i]);
        } catch (revertError) {
          console.error('Error restoring route order:', revertError);
        }
      }
      setEvents((previous) => applyRouteChanges(previous, revert));
    } finally {
      routeSavingRef.current = false;
      setRouteSaving(false);
    }

    // After an error Google decides what the day looks like
    if (failed) fetchEvents();
  };

  const handleMoveStop = (from: number, to: number) => {
    const changes = moveRouteStop(events, selectedDay, from, to);
    saveRouteChanges(changes, revertRouteChanges(events, changes), true);
  };

  const handleEditStopTime = (eventId: string) => {
    const stop = events.find((event) => event.id === eventId);
    if (!stop) return;
    setTimeChangeDialog({
      open: true,
      eventId,
      start: new Date(stop.start),
      end: new Date(stop.end),
    });
  };

  const handleEventDrop = async (info: any) => {
    try {
      const { event } = info;

      if (!window.gapi?.client?.calendar) {
        throw new Error('Google Calendar API niet geïnitialiseerd');
      }

      // Update in Google Calendar
      const eventData = {
        start: {
          dateTime: event.start.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: event.end.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      };

      const eventId = event.id as string;
      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.patch({
          calendarId: GOOGLE_CALENDAR_ID,
          eventId,
          resource: eventData,
        })
      );

      if (response.status !== 200) {
        throw new Error('Failed to update event in Google Calendar');
      }

      // Update local state
      const updatedEvent: CalendarEvent = {
        ...events.find(e => e.id === event.id)!,
        start: Number(fTimestamp(event.start)),
        end: Number(fTimestamp(event.end)),
        allDay: event.allDay,
      };

      setEvents(prevEvents =>
        prevEvents.map(e => e.id === updatedEvent.id ? updatedEvent : e)
      );

      enqueueSnackbar('Visit time updated successfully!', { variant: 'success' });
    } catch (error) {
      console.error('Error updating visit:', error);
      enqueueSnackbar(
        error instanceof Error ? error.message : 'Error updating visit time',
        { variant: 'error' }
      );
      info.revert();
    }
  };

  const handleEventResize = async (info: any) => {
    try {
      const { event } = info;

      if (!window.gapi?.client?.calendar) {
        throw new Error('Google Calendar API niet geïnitialiseerd');
      }

      // Update in Google Calendar
      const eventData = {
        start: {
          dateTime: event.start.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: event.end.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      };

      const eventId = event.id as string;
      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.patch({
          calendarId: GOOGLE_CALENDAR_ID,
          eventId,
          resource: eventData,
        })
      );

      if (response.status !== 200) {
        throw new Error('Failed to update event in Google Calendar');
      }

      // Update local state
      const updatedEvent: CalendarEvent = {
        ...events.find(e => e.id === event.id)!,
        start: Number(fTimestamp(event.start)),
        end: Number(fTimestamp(event.end)),
        allDay: event.allDay,
      };

      setEvents(prevEvents =>
        prevEvents.map(e => e.id === updatedEvent.id ? updatedEvent : e)
      );

      enqueueSnackbar('Visit duration updated successfully!', { variant: 'success' });
    } catch (error) {
      console.error('Error updating visit duration:', error);
      enqueueSnackbar(
        error instanceof Error ? error.message : 'Error updating visit duration',
        { variant: 'error' }
      );
      info.revert();
    }
  };

  const handleEventDelete = async (eventId: string) => {
    try {
      if (!window.gapi?.client?.calendar) {
        throw new Error('Google Calendar API niet geïnitialiseerd');
      }

      // First, check if we have the event in local state and check its type
      const localEvent = events.find(e => e.id === eventId);
      if (localEvent?.eventType === 'birthday') {
        enqueueSnackbar('Verjaardagsafspraken kunnen niet worden verwijderd', { variant: 'warning' });
        return;
      }

      // If not in local state or type is unknown, fetch the event to check its type
      let event: any = null;
      if (!localEvent || !localEvent.eventType) {
        const eventResponse = await withCalendarToken<any>(() =>
          window.gapi.client.calendar.events.get({
            calendarId: GOOGLE_CALENDAR_ID,
            eventId,
          })
        );

        if (eventResponse.status !== 200) {
          throw new Error('Kan afspraak niet ophalen uit Google Agenda');
        }

        event = eventResponse.result;

        // Check if event is a special type that cannot be deleted (like birthday events)
        if (event.eventType === 'birthday' || event.eventType === 'outOfOffice' || event.eventType === 'focusTime') {
          enqueueSnackbar('Dit type afspraak kan niet worden verwijderd (bijv. verjaardag)', { variant: 'warning' });
          return;
        }

        // Check if event has extendedProperties indicating it's a special event
        if (event.extendedProperties?.private?.eventType === 'birthday') {
          enqueueSnackbar('Verjaardagsafspraken kunnen niet worden verwijderd', { variant: 'warning' });
          return;
        }
      }

      // Delete from Google Calendar
      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.delete({
          calendarId: GOOGLE_CALENDAR_ID,
          eventId,
        })
      );

      if (response.status !== 204) {
        throw new Error('Kan afspraak niet verwijderen uit Google Agenda');
      }

      // Update local state
      setEvents(prevEvents => prevEvents.filter(e => e.id !== eventId));

      enqueueSnackbar('Afspraak succesvol verwijderd', { variant: 'success' });
    } catch (error: any) {
      console.error('Error deleting event:', error);

      // Check if error is about event type restriction
      if (error?.result?.error?.errors?.some((e: any) => e.reason === 'eventTypeRestriction')) {
        enqueueSnackbar('Dit type afspraak kan niet worden verwijderd (bijv. verjaardag)', { variant: 'warning' });
        return;
      }

      // Only disconnect on actual API errors, not on user-friendly warnings
      if (error?.result?.error?.code === 400 && error?.result?.error?.errors?.some((e: any) => e.reason === 'eventTypeRestriction')) {
        return;
      }

      // For other errors, show error message but don't disconnect
      enqueueSnackbar(
        error instanceof Error
          ? error.message
          : 'Error deleting event',
        { variant: 'error' }
      );
    }
  };

  // Add handler for opening time change dialog
  const handleOpenTimeChange = (eventInfo: any) => {
    setTimeChangeDialog({
      open: true,
      eventId: eventInfo.event.id,
      start: new Date(eventInfo.event.start),
      end: new Date(eventInfo.event.end),
    });
  };

  // The appointment stays in the dialog while it fades out
  const handleCloseTimeChange = () => {
    setTimeChangeDialog((previous) => ({ ...previous, open: false }));
  };

  const now = Date.now();

  // The appointment that was clicked in the calendar, and the visit to that customer before it
  const dialogEvent = events.find((event) => event.id === timeChangeDialog.eventId);
  const dialogPrevious =
    dialogEvent && !dialogEvent.allDay
      ? visitLog.lastBefore(dialogEvent, Math.min(now, dialogEvent.start))
      : null;

  // Add handler for saving time changes
  const handleSaveTimeChange = async () => {
    try {
      if (!timeChangeDialog.eventId || !timeChangeDialog.start || !timeChangeDialog.end) {
        return;
      }

      const start = timeChangeDialog.start;
      const end = timeChangeDialog.end;

      if (!window.gapi?.client?.calendar) {
        throw new Error('Google Calendar API niet geïnitialiseerd');
      }

      // Update in Google Calendar
      const eventData = {
        start: {
          dateTime: start.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: end.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      };

      const eventId = timeChangeDialog.eventId as string;
      const response = await withCalendarToken<any>(() =>
        window.gapi.client.calendar.events.patch({
          calendarId: GOOGLE_CALENDAR_ID,
          eventId,
          resource: eventData,
        })
      );

      if (response.status !== 200) {
        throw new Error('Failed to update event in Google Calendar');
      }

      // Update local state
      setEvents(prevEvents =>
        prevEvents.map(event =>
          event.id === timeChangeDialog.eventId
            ? {
              ...event,
              start: start.getTime(),
              end: end.getTime(),
            }
            : event
        )
      );

      // Force calendar refresh
      if (calendarRef.current) {
        const calendarApi = calendarRef.current.getApi();
        calendarApi.refetchEvents();
      }

      enqueueSnackbar('Afspraaktijd succesvol bijgewerkt', { variant: 'success' });
      handleCloseTimeChange();
    } catch (error) {
      console.error('Error updating event time:', error);
      enqueueSnackbar(
        error instanceof Error ? error.message : 'Error updating event time',
        { variant: 'error' }
      );
    }
  };

  return (
    <Box sx={{ display: "flex", height: "90vh" }}>
      {/* Left Panel - Calendar */}
      <Paper
        sx={{
          width: 400,
          overflow: "hidden",
          p: 1,
          borderRight: "1px solid",
          borderColor: "divider",
          display: 'flex',
          flexDirection: 'column',
          height: '100%'
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="h6">Planning</Typography>
          <GoogleCalendarAuth />
        </Stack>
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={panelView}
          onChange={handlePanelViewChange}
          aria-label="Weergave van de planning"
          sx={{
            mb: 1,
            '& .MuiToggleButton-root': { py: 0.25, fontSize: '0.8rem', textTransform: 'none' },
          }}
        >
          <ToggleButton value="calendar">Agenda</ToggleButton>
          <ToggleButton value="route">Volgorde</ToggleButton>
        </ToggleButtonGroup>

        {panelView === 'route' && (
          <RouteOrderList
            day={selectedDay}
            isToday={selectedDay === todayStart}
            stops={routeStops}
            numberColor={
              DAY_LABEL_COLORS[Math.round((selectedDay - todayStart) / (24 * 60 * 60 * 1000))] ||
              DEFAULT_LABEL_COLOR
            }
            saving={routeSaving}
            onMap={stopsOnMap}
            onMove={handleMoveStop}
            onShowOnMap={handleShowStopOnMap}
            onEditTime={handleEditStopTime}
            onDelete={handleEventDelete}
            onPreviousDay={() => calendarRef.current?.getApi().prev()}
            onNextDay={() => calendarRef.current?.getApi().next()}
            onToday={() => calendarRef.current?.getApi().today()}
          />
        )}

        <StyledCalendar sx={{
          flexGrow: 1,
          // Stays mounted: "Plan bezoek" and the day of the route follow the calendar's date.
          ...(panelView !== 'calendar' && { display: 'none' }),
          '& .fc .fc-button': {
            padding: '2px 6px',
            fontSize: '0.75rem',
            minWidth: 'auto',
            lineHeight: 1.2
          },
          // The panel shrinks with the window: what does not fit goes to the next row, not out of view.
          '& .fc .fc-toolbar': {
            flexWrap: 'wrap',
            justifyContent: 'flex-start',
            gap: '4px 8px'
          },
          '& .fc .fc-toolbar-title': {
            fontSize: '1rem'
          },
          '& .fc .fc-timegrid-slot': {
            height: '40px'
          },
          '& .fc .fc-timegrid-axis-cushion': {
            padding: '0 2px',
            fontSize: '0.7rem'
          },
          '& .fc .fc-timegrid-slot-label-cushion': {
            padding: '0 2px',
            fontSize: '0.7rem'
          }
        }}>
          <Calendar
            weekends
            editable
            droppable
            selectable
            rerenderDelay={10}
            allDayMaintainDuration
            eventResizableFromStart
            ref={calendarRef}
            events={events}
            dayMaxEventRows={3}
            eventDisplay="block"
            height="100%"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'timeGridDay,timeGridWeek,listWeek'
            }}
            buttonText={{
              today: 'Vandaag',
              day: 'Dag',
              week: 'Week',
              list: 'Lijst'
            }}
            initialView="timeGridDay"
            slotDuration="00:15:00"
            slotLabelInterval="00:30:00"
            slotMinTime="00:00:00"
            slotMaxTime="24:00:00"
            slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
            eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
            datesSet={(dates) => {
              const start = dates.start.getTime();
              const end = dates.end.getTime();
              setVisibleRange((previous) =>
                previous?.start === start && previous?.end === end ? previous : { start, end }
              );
              setSelectedDay(new Date(dates.view.calendar.getDate()).setHours(0, 0, 0, 0));
            }}
            eventDrop={handleEventDrop}
            eventResize={handleEventResize}
            eventClick={(eventInfo) => handleOpenTimeChange(eventInfo)}
            plugins={[
              listPlugin,
              dayGridPlugin,
              timeGridPlugin,
              interactionPlugin,
            ]}
            eventContent={(eventInfo) => {
              return (
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    height: '100%',
                    px: 0.5,
                    backgroundColor: eventInfo.event.backgroundColor || CALENDAR_COLOR_OPTIONS[0],
                    color: '#fff',
                    cursor: 'pointer',
                    '&:hover': {
                      filter: 'brightness(0.9)',
                    },
                  }}
                >
                  <Typography
                    noWrap
                    variant="caption"
                    sx={{
                      flexGrow: 1,
                      fontSize: '0.85em',
                      lineHeight: '1.2',
                    }}
                  >
                    {eventInfo.event.title}
                  </Typography>
                  <IconButton
                    className="delete-button"
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEventDelete(eventInfo.event.id);
                    }}
                    sx={{
                      p: 0.2,
                      color: 'white',
                      '&:hover': {
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                      }
                    }}
                  >
                    <DeleteIcon sx={{ fontSize: '1rem' }} />
                  </IconButton>
                </Box>
              );
            }}
          />
        </StyledCalendar>
      </Paper>

      {/* Right Panel - Map */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* User Type Filters - Sticky Header */}
        <Paper
          elevation={2}
          sx={{
            p: 1,
            borderRadius: 0,
            position: 'sticky',
            top: 0,
            zIndex: 1000,
            backgroundColor: 'background.paper',
            borderBottom: '1px solid',
            borderColor: 'divider'
          }}
        >
          <Stack direction="row" spacing={2} alignItems="center">
            <ToggleButton
              value="planning"
              selected={isPlanningMode}
              onChange={handleTogglePlanningMode}
              size="small"
              aria-label="planning"
              sx={{
                textTransform: 'none',
                fontSize: '0.7rem',
                py: 0.3,
                px: 1,
                minHeight: '28px',
                whiteSpace: 'nowrap',
                '&.Mui-selected': {
                  borderColor: PLANNING_MARKER_COLOR,
                  backgroundColor: `${PLANNING_MARKER_COLOR}22`,
                  color: PLANNING_MARKER_COLOR,
                  '&:hover': { backgroundColor: `${PLANNING_MARKER_COLOR}33` },
                }
              }}
            >
              <Iconify icon="solar:map-point-wave-bold" width={16} sx={{ mr: 0.5 }} />
              Planning{planningCount !== null ? ` (${planningCount})` : ''}
            </ToggleButton>

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel id="no-order-since-label" sx={{ fontSize: '0.8rem' }}>Geen bestelling sinds</InputLabel>
              <Select
                labelId="no-order-since-label"
                id="no-order-since"
                value={noOrderSince}
                label="Geen bestelling sinds"
                onChange={(e) => setNoOrderSince(e.target.value)}
                sx={{ fontSize: '0.8rem', height: '32px' }}
              >
                <MenuItem value=""><em>Geen filter</em></MenuItem>
                <MenuItem value="7">7 dagen</MenuItem>
                <MenuItem value="14">14 dagen</MenuItem>
                <MenuItem value="21">21 dagen</MenuItem>
                <MenuItem value="30">30 dagen</MenuItem>
                <MenuItem value="45">45 dagen</MenuItem>
                <MenuItem value="60">60 dagen</MenuItem>
              </Select>
            </FormControl>

            <Box>
              {/* <Typography variant="caption" sx={{ mb: 0.5, display: 'block' }}>
                Gebruikerstype
              </Typography> */}
              <ToggleButtonGroup
                value={selectedUserTypes}
                onChange={handleUserTypeChange}
                aria-label="user types"
                size="small"
                exclusive={false}
                sx={{
                  flexWrap: 'wrap',
                  '& .MuiToggleButton-root': {
                    fontSize: '0.7rem',
                    py: 0.3,
                    px: 0.8,
                    minHeight: '28px',
                  }
                }}
              >
                {USER_TYPES.map((type) => (
                  <ToggleButton
                    key={type.value}
                    value={type.value}
                    sx={{ textTransform: 'none' }}
                  >
                    {type.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              {/* <Typography variant="caption" sx={{ mb: 0.5, display: 'block' }}>
                Kleur
              </Typography> */}
              <ToggleButtonGroup
                value={isAllColorsSelected ? ["all"] : selectedColors}
                aria-label="marker colors"
                size="small"
                sx={{
                  flexWrap: 'wrap',
                  '& .MuiToggleButton-root': {
                    fontSize: '0.7rem',
                    py: 0.3,
                    px: 0.8,
                    minHeight: '28px',
                  }
                }}
              >
                {MARKER_COLORS.map((color) => (
                  <ToggleButton
                    key={color.value}
                    value={color.value === "all" ? "all" : color.color}
                    onClick={() => handleColorButtonClick(color.value === "all" ? "all" : color.color)}
                    sx={{
                      textTransform: 'none',
                      '&.Mui-selected': {
                        borderColor: color.color,
                        backgroundColor: `${color.color}22`,
                      }
                    }}
                  >
                    {color.label}
                    {color.value === 'all'
                      ? ` (${Object.values(colorCounts).reduce((sum, c) => sum + c, 0)})`
                      : colorCounts[color.color] !== undefined
                        ? ` (${colorCounts[color.color]})`
                        : ' (0)'
                    }
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>
          </Stack>
        </Paper>

        {/* Map Container */}
        <Box sx={{
          flexGrow: 1,
          position: 'relative',
          overflow: 'hidden'
        }}>
          <MapContainer
            center={[mapCenter.lat, mapCenter.lng]}
            zoom={zoom}
            style={{
              height: "100%",
              width: "100%"
            }}
          >
            <MapInitializer onMapReady={handleMapReady} />
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            <MapEventHandler />
            {currentPosition && (
              <>
                {currentAccuracy && (
                  <Pane name="accuracy-pane" style={{ zIndex: 450 }}>
                    <Circle
                      center={[currentPosition.lat, currentPosition.lng]}
                      radius={currentAccuracy}
                      pathOptions={{ color: '#1976d2', fillColor: '#1976d2', fillOpacity: 0.15, weight: 1 }}
                      interactive={false}
                    />
                  </Pane>
                )}
                <Pane name="current-location-pane" style={{ zIndex: 1200 }}>
                  <Marker
                    position={[currentPosition.lat, currentPosition.lng]}
                    icon={divIcon({
                      className: 'gm-current-location-icon',
                      html: '<div class="gm-current-location-dot"></div>',
                      iconSize: [14, 14],
                      iconAnchor: [7, 7]
                    })}
                    interactive={false}
                  />
                </Pane>
              </>
            )}
            {isPlanningMode && planningOrders
              .filter(o => o.has_coordinates && o.address.latitude != null && o.address.longitude != null)
              .map((order) => {
                const addr = order.address;
                const u = order.user;
                const customerName = (u.first_name || u.last_name)
                  ? `${u.first_name || ''} ${u.last_name || ''}`.trim()
                  : '';
                const phone = addr.phone_number || u.phone_number || u.mobile_number || u.mobile_phone;
                const calendarUser: User = {
                  id: String(u.id),
                  email: u.email,
                  first_name: u.first_name || '',
                  last_name: u.last_name || '',
                  business_name: u.business_name,
                  addresses: [],
                  phone_number: u.phone_number,
                  mobile_number: u.mobile_number,
                  mobile_phone: u.mobile_phone,
                };
                const calendarAddress: Address = {
                  id: String(addr.id ?? `order-${order.id}`),
                  street_name: addr.street_name || '',
                  house_number: `${addr.house_number || ''}${addr.house_suffix || ''}`,
                  city: addr.city || '',
                  zip_code: addr.zip_code || '',
                  country: addr.country || '',
                  latitude: addr.latitude as number,
                  longitude: addr.longitude as number,
                };
                return (
                  <Marker
                    key={`planning-${order.id}`}
                    position={[addr.latitude as number, addr.longitude as number]}
                    icon={createCustomIcon(PLANNING_MARKER_COLOR, 'P', '#212121')}
                    autoPan
                    autoPanPadding={[50, 50]}
                    interactive
                  >
                    <Popup
                      closeButton={false}
                      autoPan={true}
                      autoPanPadding={[50, 50]}
                      keepInView={true}
                      closeOnClick={false}
                      closeOnEscapeKey={true}
                      className="custom-popup"
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                        <Typography
                          component="span"
                          sx={{
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                            '&:hover': { color: 'primary.main' },
                          }}
                          onClick={() => window.open(paths.dashboard.order.details(String(order.id)), '_blank')}
                        >
                          Order {order.id}
                        </Typography>
                        <IconButton
                          size="small"
                          title="Verwijderen uit planning"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFromPlanning(order);
                          }}
                          sx={{
                            p: 0.5,
                            color: 'error.main',
                            '&:hover': { backgroundColor: 'error.lighter' },
                          }}
                        >
                          <DeleteIcon sx={{ fontSize: '1rem' }} />
                        </IconButton>
                      </Box>

                      <Typography
                        component="span"
                        sx={{
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          '&:hover': { color: 'primary.main' },
                        }}
                        onClick={() => window.open(paths.dashboard.user.edit(String(u.id)), '_blank')}
                      >
                        {customerName}
                        {u.business_name ? `${customerName ? ' - ' : ''}${u.business_name}` : ''}
                      </Typography> <br />
                      {addr.street_name} {addr.house_number}{addr.house_suffix}, {addr.city} <br />
                      {addr.zip_code}, {addr.country} <br />
                      {order.address_source === 'user' && (
                        <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>
                          (klantadres - geen verzendadres op order)
                        </Typography>
                      )}

                      <Box component="div" sx={{ mt: 1 }}>
                        <strong>Datum:</strong> {new Date(order.ordered_date).toLocaleDateString('nl-NL')}
                      </Box>
                      <Box component="div">
                        <strong>Status:</strong> {order.status}{order.is_paid ? ' · betaald' : ' · onbetaald'}
                      </Box>
                      <Box component="div">
                        <strong>Totaal:</strong> € {Number(order.total).toFixed(2)}
                      </Box>
                      {order.snelstart_order_number && (
                        <Box component="div">
                          <strong>Snelstart:</strong> {order.snelstart_order_number}
                        </Box>
                      )}

                      {phone && (
                        <Box component="div" sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                          <Iconify icon="solar:phone-bold" width={14} sx={{ mr: 0.5 }} />
                          {phone}
                        </Box>
                      )}

                      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                        <Button
                          variant="contained"
                          size="small"
                          fullWidth
                          onClick={() => handleAddToCalendar(calendarUser, calendarAddress)}
                        >
                          Plan bezoek
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          fullWidth
                          startIcon={<DeleteIcon sx={{ fontSize: '1rem' }} />}
                          onClick={() => handleRemoveFromPlanning(order)}
                        >
                          Uit planning
                        </Button>
                      </Stack>
                    </Popup>
                  </Marker>
                );
              })}
            {!isPlanningMode && users.flatMap((user) => {
              // Filter addresses that have valid coordinates
              const validAddresses = user.addresses.filter(address =>
                address.latitude &&
                address.longitude &&
                !isNaN(address.latitude) &&
                !isNaN(address.longitude)
              );

              // Create a marker for each valid address
              return validAddresses.map((address) => {
                const markerColor = user.customer_color || MARKER_COLORS[0].color;
                const visit = pinVisits.get(pinKey(user.id, address.id));
                const lastVisit = visitLog.lastAtPin(pinKey(user.id, address.id), now);
                const label = visit?.label;
                const labelBg = visit ? DAY_LABEL_COLORS[visit.diffDays] : undefined;
                return (
                  <Marker
                    key={`${user.id}-${address.id}`}
                    position={[address.latitude, address.longitude]}
                    icon={createCustomIcon(markerColor, label, labelBg)}
                    autoPan={true}
                    autoPanPadding={[50, 50]}
                    interactive={true}
                    eventHandlers={{
                      click: (e) => {
                        console.log('Marker clicked:', user.id, address.id, 'at position:', e.latlng);
                        e.originalEvent.preventDefault();
                        e.originalEvent.stopPropagation();
                      },
                      mouseover: () => {
                        console.log('Marker hover:', user.id, address.id);
                      },
                      mouseout: () => {
                        console.log('Marker mouseout:', user.id, address.id);
                      },
                      add: () => {
                        console.log('Marker added to map:', user.id, address.id);
                      }
                    }}
                  >
                    <Popup
                      closeButton={false}
                      autoPan={true}
                      autoPanPadding={[50, 50]}
                      keepInView={true}
                      closeOnClick={false}
                      closeOnEscapeKey={true}
                      className="custom-popup"
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ backgroundColor: markerColor, width: '20px', height: '20px', borderRadius: '50%', border: '2px solid white' }}>  </Box>
                        {(!!user.unpaid_orders_count || !!user.unpaid_invoices_count) && (
                          <Tooltip
                            arrow
                            title={
                              <>
                                {!!user.unpaid_orders_count && (
                                  <div>
                                    {user.unpaid_orders_count} onbetaalde order(s): € {Number(user.unpaid_orders_total || 0).toFixed(2)}
                                  </div>
                                )}
                                {!!user.unpaid_invoices_count && (
                                  <div>
                                    {user.unpaid_invoices_count} onbetaalde factuur/facturen: € {Number(user.unpaid_invoices_total || 0).toFixed(2)}
                                  </div>
                                )}
                              </>
                            }
                          >
                            <Box
                              onClick={() =>
                                window.open(
                                  `${paths.dashboard.order.root}?payment_status=unpaid&name=${encodeURIComponent(user.email || user.business_name || '')}`,
                                  '_blank'
                                )
                              }
                              sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.5,
                                px: 0.75,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor: 'error.main',
                                color: 'common.white',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Iconify icon="solar:bill-cross-bold" width={16} />
                              Onbetaald
                            </Box>
                          </Tooltip>
                        )}
                      </Box>
                      <Typography
                        component="span"
                        sx={{
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          '&:hover': {
                            color: 'primary.main',
                          }
                        }}
                        onClick={() => window.open(paths.dashboard.user.edit(user.id), '_blank')}
                      >
                        {user.first_name || user.last_name
                          ? `${user.first_name} ${user.last_name}`.trim()
                          : ''}
                        {user.business_name ? ` - ${user.business_name}` : ''}
                      </Typography> <br />
                      {address.street_name} {address.house_number}, {address.city} <br />
                      {address.zip_code}, {address.country} <br />

                      {visit && (
                        <Box component="div" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <Iconify icon="solar:calendar-bold" width={14} sx={{ mr: 0.5 }} />
                            <strong> {new Date(visit.event.start).toLocaleString('nl-NL')}</strong>
                          </Box>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEventDelete(visit.event.id);
                            }}
                            sx={{
                              p: 0.5,
                              color: 'error.main',
                              '&:hover': {
                                backgroundColor: 'error.lighter',
                              }
                            }}
                          >
                            <DeleteIcon sx={{ fontSize: '1rem' }} />
                          </IconButton>
                        </Box>
                      )}

                      <Box component="div" sx={{ mt: visit ? 0.5 : 1 }}>
                        <LastVisit
                          label="Laatste bezoek"
                          visit={lastVisit}
                          now={now}
                          historyRead={olderEvents !== null}
                        />
                      </Box>

                      {user.branch && (
                        <Box component="div" sx={{ mt: 1 }}>
                          <strong>Filiaal:</strong> {user.branch}
                        </Box>
                      )}

                      {user.type && (
                        <Box component="div">
                          <strong>Type:</strong> {user.type}
                        </Box>
                      )}

                      {user.contact_person_branch && (
                        <Box component="div">
                          <strong>Contactpersoon:</strong> {user.contact_person_branch}
                        </Box>
                      )}

                      {user.mobile_number && (
                        <Box component="div" sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                          <Iconify icon="solar:smartphone-bold" width={14} sx={{ mr: 0.5 }} />
                          {user.mobile_number}
                        </Box>
                      )}

                      {user.mobile_phone && user.mobile_phone !== user.mobile_number && (
                        <Box component="div" sx={{ display: 'flex', alignItems: 'center' }}>
                          <Iconify icon="solar:smartphone-bold" width={14} sx={{ mr: 0.5 }} />
                          {user.mobile_phone}
                        </Box>
                      )}

                      {user.phone_number && (
                        <Box component="div" sx={{ display: 'flex', alignItems: 'center' }}>
                          <Iconify icon="solar:phone-bold" width={14} sx={{ mr: 0.5 }} />
                          {user.phone_number}
                        </Box>
                      )}

                      {user.days_closed && (
                        <Box component="div" sx={{ mt: 1 }}>
                          <strong>Gesloten dagen:</strong> {user.days_closed}
                        </Box>
                      )}

                      {user.days_no_delivery && (
                        <Box component="div">
                          <strong>Geen bezorging op:</strong> {user.days_no_delivery}
                        </Box>
                      )}

                      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                        <Button
                          variant="contained"
                          size="small"
                          onClick={() => handleAddToCalendar(user, address)}
                          fullWidth
                        >
                          Plan bezoek
                        </Button>
                        <Button
                          variant="outlined"
                          color="primary"
                          size="small"
                     fullWidth
                          startIcon={<Iconify icon="solar:user-bold" width={16} />}
                          sx={{
                            borderColor: 'primary.main',
                            '&:hover': {
                              backgroundColor: 'primary.lighter',
                              borderColor: 'primary.dark',
                            }
                          }}
                          onClick={() => window.open(`https://europowerbv.com?klant=${encodeURIComponent(user.email || '')}`, '_blank')}
                        >
                          Klant
                        </Button>
                      </Stack>
                    </Popup>
                  </Marker>
                );
              });
            })}
          </MapContainer>

          {(isLoading || planningLoading) && (
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.7)',
                zIndex: 1000,
              }}
            >
              <CircularProgress />
            </Box>
          )}
          {/* Debug and Locate buttons */}
          <Box
            sx={{
              position: 'absolute',
              right: 12,
              bottom: 12,
              zIndex: 1100,
              display: 'flex',
              flexDirection: 'column',
              gap: 1
            }}
          >
            <IconButton
              color="secondary"
              onClick={() => {
                console.log('Debug button clicked');
                const markers = document.querySelectorAll('.leaflet-marker-icon');
                console.log('Markers found:', markers.length);
                markers.forEach((marker, i) => {
                  console.log(`Marker ${i}:`, marker);
                  console.log('Touch action:', getComputedStyle(marker).touchAction);
                  console.log('Pointer events:', getComputedStyle(marker).pointerEvents);
                });
              }}
              sx={{
                bgcolor: 'background.paper',
                boxShadow: 3,
                '&:hover': { bgcolor: 'background.paper' }
              }}
            >
              <Iconify icon="material-symbols:bug-report" width={22} />
            </IconButton>
            <IconButton
              color="primary"
              onClick={centerOnCurrentLocation}
              disabled={!currentPosition}
              sx={{
                bgcolor: 'background.paper',
                boxShadow: 3,
                '&:hover': { bgcolor: 'background.paper' }
              }}
            >
              <Iconify icon="material-symbols:my-location-rounded" width={22} />
            </IconButton>
          </Box>
        </Box>
      </Box>

      {/* Add Time Change Dialog */}
      <Dialog open={timeChangeDialog.open} onClose={handleCloseTimeChange}>
        <DialogTitle>Afspraaktijd wijzigen</DialogTitle>
        <DialogContent>
          {dialogEvent && (
            <Box>
              <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                {dialogEvent.title}
              </Typography>
              {/* Without a pin on the map it may be a meeting: then only a visit that was found */}
              {dialogPrevious && (dialogPrevious.visit || dialogPrevious.atPin) && (
                <Typography component="div" variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
                  <LastVisit
                    label="Vorig bezoek"
                    visit={dialogPrevious.visit}
                    now={now}
                    historyRead={olderEvents !== null}
                  />
                </Typography>
              )}
            </Box>
          )}
          <Stack spacing={3} sx={{ mt: 2 }}>
            <MobileDateTimePicker
              label="Start tijd"
              value={timeChangeDialog.start}
              onChange={(newValue: Date | null) => {
                if (newValue) {
                  setTimeChangeDialog(prev => ({
                    ...prev,
                    start: newValue,
                    // Automatically adjust end time to maintain duration
                    end: prev.end && prev.start
                      ? new Date(newValue.getTime() + (prev.end.getTime() - prev.start.getTime()))
                      : prev.end,
                  }));
                }
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                },
              }}
            />
            <MobileDateTimePicker
              label="Eind tijd"
              value={timeChangeDialog.end}
              onChange={(newValue: Date | null) => {
                if (newValue) {
                  setTimeChangeDialog(prev => ({
                    ...prev,
                    end: newValue,
                  }));
                }
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseTimeChange}>Annuleren</Button>
          <Button
            variant="contained"
            onClick={handleSaveTimeChange}
            disabled={!timeChangeDialog.start || !timeChangeDialog.end}
          >
            Opslaan
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Map;
