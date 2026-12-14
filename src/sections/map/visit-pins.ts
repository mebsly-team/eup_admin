// Links the calendar's appointments to the pins on the map and works out the number a pin shows.
//
// Not every appointment comes from "Plan bezoek". Many are typed in Google Calendar by hand
// ("04 - Sbc bvba — Merksem"): no stored customer id, the business name instead of the contact's
// name, and an address worded differently from the customer record (Merksem / Antwerpen, 2170).

export type VisitEvent = {
  id: string;
  title: string;
  description?: string;
  location?: string;
  start: number;
  end: number;
  allDay?: boolean;
  userId?: string;
};

type PinAddress = {
  id: string | number;
  street_name?: string | null;
  house_number?: string | number | null;
  house_suffix?: string | null;
  city?: string | null;
  zip_code?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_delivery_address?: boolean;
};

type PinUser = {
  id: string | number;
  first_name?: string | null;
  last_name?: string | null;
  business_name?: string | null;
  addresses: PinAddress[];
};

type Pin = {
  key: string;
  userId: string;
  place: string;
  isDelivery: boolean;
  addressPhrases: string[];
  zipPhrases: string[];
  city: string;
  names: string[];
};

export type PinVisit<E extends VisitEvent = VisitEvent> = {
  event: E;
  label: number;
  /** Days between the appointment and today; decides the colour of the number. */
  diffDays: number;
};

type DateRange = { start: number; end: number };

const VISIT_WINDOW_DAYS = 10;
const MIN_NAME_LENGTH = 4;
const DAY_OPENS_AT = 8;
const DAY_CLOSES_AT = 20;

export const pinKey = (userId: string | number, addressId: string | number) =>
  `${userId}-${addressId}`;

// "B.V." = "BV", "Özkan" = "ozkan", "Sbc bvba — Merksem" = "sbc bvba merksem"
const normalize = (value: unknown) =>
  String(value ?? '')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

// Padded with spaces, so that an includes() only finds whole words: 36 is not found in 368.
const pad = (text: string) => ` ${text} `;

const addressPhrases = (address: PinAddress) => {
  const street = normalize(address.street_name);
  if (!street) return [];

  // "368 bus 2" is still number 368
  const house = normalize(address.house_number).split(' ')[0];
  const suffix = normalize(address.house_suffix);

  // A street without a number says too little: it would match the whole street.
  if (!house) return /\d/.test(street) ? [street] : [];
  if (street.endsWith(` ${house}`)) return [street];

  const base = `${street} ${house}`;
  return suffix ? [base, `${base}${suffix}`, `${base} ${suffix}`] : [base];
};

const zipPhrases = (zip: unknown) => {
  // "2628 HN" and "2628HN" are the same postcode, "B-2170" is 2170
  const compact = normalize(zip)
    .replace(/\s/g, '')
    .replace(/^[a-z]{1,2}(?=\d)/, '');
  if (!compact) return [];
  const spaced = compact.replace(/^(\d+)([a-z]+)$/, '$1 $2');
  return spaced === compact ? [compact] : [compact, spaced];
};

const customerNames = (user: PinUser) => {
  const first = normalize(user.first_name);
  const last = normalize(user.last_name);
  const names = [normalize(user.business_name)];
  if (first && last) {
    names.push(`${first} ${last}`, `${last} ${first}`);
  } else {
    names.push(first || last);
  }
  return Array.from(new Set(names)).filter((name) => name.length >= MIN_NAME_LENGTH);
};

const hasCoordinates = (address: PinAddress) =>
  !!address.latitude &&
  !!address.longitude &&
  !Number.isNaN(Number(address.latitude)) &&
  !Number.isNaN(Number(address.longitude));

const buildPins = (users: PinUser[]) => {
  const pins: Pin[] = [];
  users.forEach((user) => {
    const names = customerNames(user);
    user.addresses.filter(hasCoordinates).forEach((address) => {
      pins.push({
        key: pinKey(user.id, address.id),
        userId: String(user.id),
        // About 10 metres: the same shop entered twice counts as one place.
        place: `${Number(address.latitude).toFixed(4)},${Number(address.longitude).toFixed(4)}`,
        isDelivery: !!address.is_delivery_address,
        addressPhrases: addressPhrases(address),
        zipPhrases: zipPhrases(address.zip_code),
        city: normalize(address.city),
        names,
      });
    });
  });
  return pins;
};

const ifOnePlace = (pins: Pin[]) =>
  pins.length && new Set(pins.map((pin) => pin.place)).size === 1 ? pins : null;

const findPinsForEvent = (event: VisitEvent, pins: Pin[], pinsByUser: Map<string, Pin[]>) => {
  const title = pad(normalize(event.title));
  const text = pad(normalize(`${event.title} ${event.location ?? ''} ${event.description ?? ''}`));

  const atAddress = (pin: Pin) => pin.addressPhrases.some((phrase) => text.includes(pad(phrase)));
  const inArea = (pin: Pin) =>
    pin.zipPhrases.some((zip) => text.includes(pad(zip))) ||
    (!!pin.city && text.includes(pad(pin.city)));
  const nameLength = (pin: Pin) =>
    Math.max(0, ...pin.names.filter((name) => title.includes(pad(name))).map((name) => name.length));

  // 1. "Plan bezoek" stores the customer on the appointment.
  // Google hands it back as text, while the map API sends the id as a number.
  const ownPins = event.userId ? pinsByUser.get(String(event.userId)) : undefined;
  if (ownPins) {
    const atOwnAddress = ownPins.filter(atAddress);
    if (atOwnAddress.length) return atOwnAddress;
    const onlyPlace = ifOnePlace(ownPins);
    if (onlyPlace) return onlyPlace;
  }

  // 2. Street and number, confirmed by the postcode, the city or the customer's name.
  const addressed = pins.filter((pin) => atAddress(pin) && (inArea(pin) || nameLength(pin) > 0));
  if (addressed.length) {
    const named = addressed.filter((pin) => nameLength(pin) > 0);
    return named.length ? named : addressed;
  }

  // 3. Only the name. The longest name wins, so "Ali Market 2" does not also light up "Ali Market".
  let longest = 0;
  let named: Pin[] = [];
  pins.forEach((pin) => {
    const length = nameLength(pin);
    if (length > longest) {
      longest = length;
      named = [pin];
    } else if (length && length === longest) {
      named.push(pin);
    }
  });

  // One place only: several shops under one name without an address would be a guess.
  return (
    ifOnePlace(named) ||
    ifOnePlace(named.filter(inArea)) ||
    ifOnePlace(named.filter((pin) => pin.isDelivery)) ||
    []
  );
};

const wordsOf = (text: string) => text.split(' ').filter(Boolean);

// Finds the pins of an appointment without checking every pin: a year of appointments against a
// few thousand pins is too much for that. An address or a name can only be in a text that has
// each of its words, so the pins are filed under the rarest word of each of their phrases, and an
// appointment is only compared with the pins filed under one of its own words.
const createPinFinder = (users: PinUser[]) => {
  const pins = buildPins(users);
  const pinsByUser = new Map<string, Pin[]>();
  pins.forEach((pin) => {
    pinsByUser.set(pin.userId, [...(pinsByUser.get(pin.userId) || []), pin]);
  });

  const phrasesOf = (pin: Pin) => [...pin.addressPhrases, ...pin.names];

  const pinsWithWord = new Map<string, number>();
  pins.forEach((pin) => {
    new Set(phrasesOf(pin).flatMap(wordsOf)).forEach((word) => {
      pinsWithWord.set(word, (pinsWithWord.get(word) || 0) + 1);
    });
  });
  const count = (word: string) => pinsWithWord.get(word) || 0;

  const filed = new Map<string, Set<number>>();
  pins.forEach((pin, index) => {
    phrasesOf(pin).forEach((phrase) => {
      const rarest = wordsOf(phrase).reduce((a, b) => (count(b) < count(a) ? b : a));
      const indexes = filed.get(rarest);
      if (indexes) indexes.add(index);
      else filed.set(rarest, new Set([index]));
    });
  });

  return (event: VisitEvent) => {
    const text = normalize(`${event.title} ${event.location ?? ''} ${event.description ?? ''}`);
    const found = new Set<number>();
    new Set(wordsOf(text)).forEach((word) => {
      filed.get(word)?.forEach((index) => found.add(index));
    });
    const candidates = Array.from(found)
      .sort((a, b) => a - b)
      .map((index) => pins[index]);
    return findPinsForEvent(event, candidates, pinsByUser);
  };
};

// A number at the start of the title is the number the planner chose: "04 - Sbc bvba", "4. Sbc".
// Times such as "10:30 Overleg" are not, hence the letter after the separator.
const ROUTE_NUMBER = /^(\s*)(\d{1,3})(\s*[-–—.:)]+\s*)(?=\p{L})/u;

const routeNumber = (title: string) => {
  const match = ROUTE_NUMBER.exec(title);
  const value = match ? Number(match[2]) : 0;
  return value > 0 ? value : null;
};

/** The title without the planner's number: the list shows the number next to it. */
export const stripRouteNumber = (title: string) =>
  routeNumber(title) ? title.replace(ROUTE_NUMBER, '') : title;

// "04 - Sbc bvba" with 5 becomes "05 - Sbc bvba": the planner's own way of writing stays.
const withRouteNumber = (title: string, number: number) =>
  routeNumber(title)
    ? title.replace(
        ROUTE_NUMBER,
        (_match, lead: string, digits: string, separator: string) =>
          `${lead}${String(number).padStart(digits.length, '0')}${separator}`
      )
    : `${String(number).padStart(2, '0')} - ${title.trim()}`;

const dayLabels = (dayEvents: VisitEvent[]) => {
  const labels = new Map<string, number>();
  const taken = new Set<number>();

  dayEvents.forEach((event) => {
    const number = routeNumber(event.title);
    if (number) {
      labels.set(event.id, number);
      taken.add(number);
    }
  });

  // The others continue from the stop before them: a visit added behind "06" becomes 7.
  let next = 1;
  dayEvents.forEach((event) => {
    const number = labels.get(event.id);
    if (number) {
      next = Math.max(next, number + 1);
      return;
    }
    while (taken.has(next)) next += 1;
    labels.set(event.id, next);
    taken.add(next);
    next += 1;
  });

  return labels;
};

const startOfDay = (timestamp: number) => new Date(timestamp).setHours(0, 0, 0, 0);

export const addDays = (timestamp: number, days: number) => {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
};

const inRange = (timestamp: number, range?: DateRange | null) =>
  !!range && timestamp >= range.start && timestamp < range.end;

// The day on screen first, then the next visit. Only without either the last visit: a visit of
// last week must not hide the one planned for tomorrow.
const pickEvent = <E extends VisitEvent>(sorted: E[], today: number, visible?: DateRange | null) =>
  sorted.find((event) => inRange(event.start, visible)) ||
  sorted.find((event) => event.start >= today) ||
  sorted[sorted.length - 1];

export function matchVisitsToPins<E extends VisitEvent>(
  events: E[],
  users: PinUser[],
  { today, visibleRange }: { today: number; visibleRange?: DateRange | null }
) {
  const result = new Map<string, PinVisit<E>>();

  // All-day items (birthdays, holidays) are not stops on the route.
  const timedEvents = events.filter((event) => !event.allDay).sort((a, b) => a.start - b.start);

  const window = {
    start: addDays(today, -VISIT_WINDOW_DAYS),
    end: addDays(today, VISIT_WINDOW_DAYS + 1),
  };
  const relevantEvents = timedEvents.filter(
    (event) => inRange(event.start, window) || inRange(event.start, visibleRange)
  );
  if (!relevantEvents.length) return result;

  const findPins = createPinFinder(users);

  const eventsByPin = new Map<string, E[]>();
  relevantEvents.forEach((event) => {
    findPins(event).forEach((pin) => {
      eventsByPin.set(pin.key, [...(eventsByPin.get(pin.key) || []), event]);
    });
  });

  const labelsByDay = new Map<number, Map<string, number>>();
  eventsByPin.forEach((pinEvents, key) => {
    const event = pickEvent(pinEvents, today, visibleRange);
    const day = startOfDay(event.start);

    let labels = labelsByDay.get(day);
    if (!labels) {
      labels = dayLabels(timedEvents.filter((other) => startOfDay(other.start) === day));
      labelsByDay.set(day, labels);
    }

    result.set(key, {
      event,
      label: labels.get(event.id) as number,
      diffDays: Math.round((day - today) / (24 * 60 * 60 * 1000)),
    });
  });

  return result;
}

// ----------------------------------------------------------------------
// When a customer was last visited: the last appointment with them in the calendar.

export type VisitLog<E extends VisitEvent = VisitEvent> = {
  /** The last appointment at a pin that started before `before`. */
  lastAtPin: (key: string, before: number) => E | undefined;
  /**
   * The last appointment before `before` with the customer of `event`. Without a pin on the map
   * for it (`atPin`), the appointment is known by its stored customer or its title only, and it
   * may not be a visit at all.
   */
  lastBefore: (event: VisitEvent, before: number) => { visit?: E; atPin: boolean };
};

// What the map shows for an appointment without a title
const NO_TITLE = 'untitled event';

export function buildVisitLog<E extends VisitEvent>(events: E[], users: PinUser[]): VisitLog<E> {
  // The calendar is read in parts that may overlap: the later copy is the newer one.
  const unique = new Map<string, E>();
  events.forEach((event) => {
    if (!event.allDay) unique.set(event.id, event);
  });
  const timedEvents = Array.from(unique.values()).sort((a, b) => a.start - b.start);

  const findPins = createPinFinder(users);
  const pinGroups = (event: VisitEvent) => findPins(event).map((pin) => `pin:${pin.key}`);
  // "04 - Sbc bvba" last week and "07 - Sbc bvba" today are the same customer
  const otherGroups = (event: VisitEvent) => {
    const groups = event.userId ? [`user:${event.userId}`] : [];
    const title = normalize(stripRouteNumber(event.title));
    if (title.length >= MIN_NAME_LENGTH && title !== NO_TITLE) groups.push(`title:${title}`);
    return groups;
  };

  // Oldest first in every group
  const byGroup = new Map<string, E[]>();
  timedEvents.forEach((event) => {
    [...pinGroups(event), ...otherGroups(event)].forEach((group) => {
      const list = byGroup.get(group);
      if (list) list.push(event);
      else byGroup.set(group, [event]);
    });
  });

  const last = (groups: string[], before: number, exceptId?: string) => {
    let latest: E | undefined;
    groups.forEach((group) => {
      const list = byGroup.get(group) || [];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].start < before && list[i].id !== exceptId) {
          if (!latest || list[i].start > latest.start) latest = list[i];
          break;
        }
      }
    });
    return latest;
  };

  return {
    lastAtPin: (key, before) => last([`pin:${key}`], before),
    lastBefore: (event, before) => {
      // A customer with several shops: the pins say which shop, the stored customer does not.
      const atPins = pinGroups(event);
      return atPins.length
        ? { visit: last(atPins, before, event.id), atPin: true }
        : { visit: last(otherGroups(event), before, event.id), atPin: false };
    },
  };
}

const DAY = 24 * 60 * 60 * 1000;

/** "vandaag", "gisteren", "9 dagen geleden", "5 weken geleden", "4 maanden geleden" */
export const visitAge = (visit: number, now: number) => {
  const days = Math.round((startOfDay(now) - startOfDay(visit)) / DAY);
  if (days <= 0) return 'vandaag';
  if (days === 1) return 'gisteren';
  if (days < 14) return `${days} dagen geleden`;
  if (days < 63) return `${Math.round(days / 7)} weken geleden`;
  return `${Math.round(days / 30.44)} maanden geleden`;
};

// Start of a new visit on the given day, or null when the day is full. A new visit goes behind the
// last appointment, so that the route keeps its order; an evening appointment or an all-day item
// must not block a day that still has room.
export function findVisitSlot(events: VisitEvent[], day: Date, durationMs: number) {
  const opens = new Date(day).setHours(DAY_OPENS_AT, 0, 0, 0);
  const closes = new Date(day).setHours(DAY_CLOSES_AT, 0, 0, 0);
  const dayStart = new Date(day).setHours(0, 0, 0, 0);
  const dayEnd = new Date(day).setHours(23, 59, 59, 999);

  const appointments = events
    .filter((event) => !event.allDay && event.start >= dayStart && event.start <= dayEnd)
    .sort((a, b) => a.start - b.start);

  const afterLast = Math.max(opens, ...appointments.map((event) => event.end));
  if (afterLast + durationMs <= closes) return afterLast;

  let free = opens;
  for (let i = 0; i < appointments.length; i += 1) {
    if (Math.min(appointments[i].start, closes) - free >= durationMs) return free;
    free = Math.max(free, appointments[i].end);
  }
  return null;
}

// ----------------------------------------------------------------------
// The route of one day, and moving a stop to another place in it.

export type RouteStop<E extends VisitEvent = VisitEvent> = { event: E; label: number };

/** What has to be written to the calendar: only the fields that changed. */
export type RouteChange = { id: string; title?: string; start?: number; end?: number };

const MINUTE = 60 * 1000;

/** The appointments of a day in the order of their numbers on the map. */
export function dayRoute<E extends VisitEvent>(events: E[], day: number): RouteStop<E>[] {
  const dayStart = startOfDay(day);
  const dayEvents = events
    .filter((event) => !event.allDay && startOfDay(event.start) === dayStart)
    .sort((a, b) => a.start - b.start);
  const labels = dayLabels(dayEvents);

  return dayEvents
    .map((event) => ({ event, label: labels.get(event.id) as number }))
    .sort((a, b) => a.label - b.label || a.event.start - b.event.start);
}

export const applyRouteChanges = <E extends VisitEvent>(events: E[], changes: RouteChange[]): E[] => {
  if (!changes.length) return events;
  const byId = new Map(changes.map((change) => [change.id, change]));
  return events.map((event) => {
    const change = byId.get(event.id);
    return change ? { ...event, ...change } : event;
  });
};

/** The changes that put everything back the way it was before `changes`. */
export const revertRouteChanges = <E extends VisitEvent>(
  events: E[],
  changes: RouteChange[]
): RouteChange[] => {
  const byId = new Map(events.map((event) => [event.id, event]));
  return changes.flatMap((change) => {
    const event = byId.get(change.id);
    if (!event) return [];
    return [
      {
        id: change.id,
        ...(change.title !== undefined && { title: event.title }),
        ...(change.start !== undefined && { start: event.start, end: event.end }),
      },
    ];
  });
};

const moved = <T>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// The times and the numbers of the day stay where they are, the stops change places. A stop keeps
// its own length, so a long visit that moves forward pushes the ones behind it back, and a break
// between two stops stays between the stops at those places.
const rearrange = <E extends VisitEvent>(
  before: RouteStop<E>[],
  after: RouteStop<E>[],
  numberEveryStop: boolean
): RouteChange[] => {
  const numbers = before.map((stop) => stop.label).sort((a, b) => a - b);
  const slots = before
    .map(({ event }) => ({ start: event.start, end: event.end }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  // Appointments that overlap cannot be laid out one behind the other without growing the day:
  // then each stop only takes the start of its new place.
  const backToBack = slots.every((slot, i) => i === 0 || slot.start >= slots[i - 1].end);

  const changes: RouteChange[] = [];
  let cursor = slots[0].start;
  let previousStart = -Infinity;

  after.forEach(({ event }, i) => {
    const length = event.end - event.start;
    const start = backToBack ? cursor : Math.max(slots[i].start, previousStart + MINUTE);
    const end = start + length;
    previousStart = start;
    if (backToBack && i < slots.length - 1) cursor = end + (slots[i + 1].start - slots[i].end);

    const number = numberEveryStop ? i + 1 : numbers[i];
    const title =
      numberEveryStop || routeNumber(event.title) ? withRouteNumber(event.title, number) : event.title;

    const change: RouteChange = { id: event.id };
    if (title !== event.title) change.title = title;
    if (start !== event.start || end !== event.end) {
      change.start = start;
      change.end = end;
    }
    if (change.title !== undefined || change.start !== undefined) changes.push(change);
  });

  return changes;
};

/**
 * Moves the stop at `from` to `to` in the route of a day. Only the stops between the two places
 * are touched. Returns what to write to the calendar.
 */
export function moveRouteStop<E extends VisitEvent>(
  events: E[],
  day: number,
  from: number,
  to: number
): RouteChange[] {
  const route = dayRoute(events, day);
  const inRoute = (index: number) => Number.isInteger(index) && index >= 0 && index < route.length;
  if (from === to || !inRoute(from) || !inRoute(to)) return [];

  const wanted = moved(route, from, to);
  const low = Math.min(from, to);
  const high = Math.max(from, to) + 1;
  const changes = rearrange(route.slice(low, high), wanted.slice(low, high), false);

  // A day with numbers typed in some titles only, and not in the order of the times, can come out
  // in another order than the one asked for. Then every stop of the day gets its number written.
  const order = (stops: RouteStop<E>[]) => stops.map((stop) => stop.event.id).join('|');
  if (order(dayRoute(applyRouteChanges(events, changes), day)) === order(wanted)) return changes;

  return rearrange(route, wanted, true);
}
