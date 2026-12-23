import { useSnackbar } from 'src/components/snackbar';

import { setCardStatus } from '../api';
import { CARD_STATUS } from '../constants';
import ReasonDialog from './reason-dialog';
import { Card, CardStatus, CustomerRef } from '../types';

// ----------------------------------------------------------------------

export type StatusChange = {
  customer: CustomerRef;
  card: Card;
  next: CardStatus;
  agreementSigned: boolean;
};

type Props = StatusChange & {
  onClose: VoidFunction;
  onDone: VoidFunction;
};

function describe({ card, next, agreementSigned }: StatusChange) {
  if (next === 'blocked') {
    return {
      title: 'Kaart blokkeren',
      confirmLabel: 'Blokkeren',
      confirmColor: 'error' as const,
      done: 'Kaart geblokkeerd',
      notice: {
        severity: 'warning' as const,
        text: 'De klant ziet dat de kaart tijdelijk niet actief is, zonder uw reden.',
      },
    };
  }
  if (next === 'cancelled') {
    return {
      title: 'Kaart intrekken',
      confirmLabel: 'Intrekken',
      confirmColor: 'error' as const,
      done: 'Kaart ingetrokken',
      notice: {
        severity: 'error' as const,
        text: 'Intrekken is definitief. De kaart kan niet opnieuw worden geactiveerd.',
      },
    };
  }
  if (next === 'rejected') {
    return {
      title: 'Aanvraag afwijzen',
      confirmLabel: 'Afwijzen',
      confirmColor: 'error' as const,
      done: 'Aanvraag afgewezen',
      notice: {
        severity: 'warning' as const,
        text: 'De klant ziet dat de aanvraag niet is goedgekeurd, zonder uw reden. Een nieuwe aanvraag blijft mogelijk.',
      },
    };
  }
  if (card.status === 'blocked') {
    return {
      title: 'Blokkade opheffen',
      confirmLabel: 'Blokkade opheffen',
      done: 'Blokkade opgeheven',
    };
  }
  return {
    title: 'Kaart goedkeuren',
    confirmLabel: 'Goedkeuren',
    done: 'Kaart goedgekeurd',
    notice: agreementSigned
      ? undefined
      : {
          severity: 'warning' as const,
          text: 'De klant heeft nog geen akkoord gegeven op de overeenkomst.',
        },
  };
}

export default function CardStatusDialog({ onClose, onDone, ...change }: Props) {
  const { enqueueSnackbar } = useSnackbar();
  const { customer, card, next } = change;
  const { done, ...dialog } = describe(change);

  const handleConfirm = async (reason: string) => {
    await setCardStatus(customer.id, next, reason);
    enqueueSnackbar(`${done} voor ${customer.name}`);
    onDone();
  };

  return (
    <ReasonDialog
      {...dialog}
      summary={[
        ['Klant', customer.name],
        ['Kaart', card.number],
        ['Huidige status', CARD_STATUS[card.status].label],
      ]}
      onClose={onClose}
      onConfirm={handleConfirm}
    />
  );
}
