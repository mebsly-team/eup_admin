// The product form keeps what was typed when a save is attempted. A save that
// fails leaves that draft behind, so the work can be picked up again later.
// The draft remembers which product it belongs to: loading it into another
// product's form would overwrite that product.

const DRAFT_KEY = 'productFormDraft';
// Until December 2026 the draft lived under this key, shared with the employee
// form and without the product it belonged to.
const LEGACY_KEY = 'formData';
// Added to the address when "Verdergaan" opens the draft's own product.
export const RESUME_PARAM = 'concept';

export type ProductFormDraft = {
  // null for a product that was never saved (the "new product" page).
  productId: string | null;
  title: string;
  savedAt: string;
  data: Record<string, any>;
};

export function readProductDraft(): ProductFormDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || typeof draft !== 'object' || !draft.data) return null;
    return {
      productId: draft.productId ? String(draft.productId) : null,
      title: draft.title || '',
      savedAt: Number.isNaN(Date.parse(draft.savedAt)) ? '' : draft.savedAt,
      data: draft.data,
    };
  } catch (error) {
    return null;
  }
}

export function saveProductDraft(productId: string | number | null | undefined, data: Record<string, any>) {
  try {
    const draft: ProductFormDraft = {
      productId: productId ? String(productId) : null,
      title: data?.title || data?.title_long || '',
      savedAt: new Date().toISOString(),
      data,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    // A full or blocked storage only costs the draft, never the save itself.
  }
}

export function clearProductDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    // Nothing to clear.
  }
}

// An old draft cannot be matched to a product, and the employee form would
// load it into its own fields. Product drafts are recognised by their fields.
export function dropLegacyProductDraft() {
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    if (legacy && typeof legacy === 'object' && 'ean' in legacy && 'title_long' in legacy) {
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch (error) {
    // Unreadable data is left for its owner.
  }
}

export function isDraftOfProduct(draft: ProductFormDraft | null, productId?: string | number | null) {
  if (!draft) return false;
  return (draft.productId || '') === (productId ? String(productId) : '');
}
