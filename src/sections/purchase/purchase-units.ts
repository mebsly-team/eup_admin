// Bundle products (package/box/pallet) carry the EAN of their loose product but
// are never bought from a supplier themselves.
const EXCLUDED_PURCHASE_UNITS = ['pak', 'package', 'box', 'pallet_layer', 'pallet_full'];

export const isPurchasableProduct = (product: { unit?: string | null }) =>
  !EXCLUDED_PURCHASE_UNITS.includes(product.unit ?? '');
