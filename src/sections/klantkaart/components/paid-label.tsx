import Label from 'src/components/label';

// ----------------------------------------------------------------------

export default function PaidLabel({ paid }: { paid: boolean }) {
  return <Label color={paid ? 'success' : 'warning'}>{paid ? 'Ja' : 'Nee'}</Label>;
}
