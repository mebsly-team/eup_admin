/* eslint-disable no-nested-ternary */
import * as Yup from 'yup';
import { format } from 'date-fns';
import { useForm, useFieldArray } from 'react-hook-form';
import { useLocation } from 'react-router-dom';
import 'yet-another-react-lightbox/styles.css';
import Lightbox from 'yet-another-react-lightbox';
import { yupResolver } from '@hookform/resolvers/yup';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { Droppable, Draggable, DragDropContext } from 'react-beautiful-dnd';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Card from '@mui/material/Card';
import Tabs from '@mui/material/Tabs';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Unstable_Grid2';
import { useTheme } from '@mui/material/styles';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import FormHelperText from '@mui/material/FormHelperText';
import InputAdornment from '@mui/material/InputAdornment';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Link, alpha, Alert, Chip, MenuItem, IconButton, ListItemIcon, LinearProgress, Switch, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, List, ListItem, ListItemText } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useResponsive } from 'src/hooks/use-responsive';

import axiosInstance from 'src/utils/axios';

import { useTranslate } from 'src/locales';
import { countries } from 'src/assets/data';
import { useGetProduct } from 'src/api/product';
import { HOST_API, IMAGE_FOLDER_PATH } from 'src/config-global';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import { useSnackbar } from 'src/components/snackbar';
import ImageGallery from 'src/components/imageGallery';
import CountrySelect from 'src/components/country-select';
import { ConfirmDialog } from 'src/components/custom-dialog';
import FormProvider, {
  RHFEditor,
  RHFSelect,
  RHFSwitch,
  RHFCheckbox,
  RHFTextField,
  RHFAutocomplete,
} from 'src/components/hook-form';

import { CategorySelector } from 'src/sections/category/CategorySelector';

import Rating from './Rating';
import {
  RESUME_PARAM,
  readProductDraft,
  saveProductDraft,
  clearProductDraft,
  isDraftOfProduct,
  dropLegacyProductDraft,
} from './product-form-draft';
import ProductVariantForm from './product-variant-form';
import ProductSiblingForm from './product-sibling-form';
import ProductDetailsHistory from './product-details-history';
import ProductSuppliersCard, { cheapestOffer } from '../product-supplier/product-suppliers-card';
import { IProductSupplier } from 'src/types/product';
import { useAuthContext } from 'src/auth/hooks';
import { random } from 'lodash';

// ----------------------------------------------------------------------
const allowedEmails = ['info@europowerbv.com', 'm.sahin@europowerbv.nl', "hatice.sahin@europowerbv.nl"];

// The dashboard header is fixed: one bar on small screens, two from lg up.
const STICKY_TOP = { xs: 64, lg: 128 };
// Below the form's own sticky header.
const SIDE_STICKY_TOP = { xs: 196, lg: 260 };
const SECTION_SX = { scrollMarginTop: { xs: 80, md: 188, lg: 252 } };
const HEADER_WRAP_SX = { flexWrap: 'wrap', rowGap: 1 };

const FLAG_GROUPS = [
  {
    title: 'Verkoop',
    flags: ['is_featured', 'sell_first', 'is_clearance', 'is_party_sale', 'is_regular', 'is_used'],
  },
  {
    title: 'Toegang',
    flags: ['is_only_for_logged_in_user', 'is_only_for_export', 'has_electronic_barcode'],
  },
  { title: 'Externe kanalen', flags: ['is_listed_on_marktplaats', 'is_listed_on_2dehands'] },
];

const formatEuro = (amount: number) => `€ ${amount.toFixed(2).replace('.', ',')}`;

type Props = {
  id?: string;
  headerActions?: React.ReactNode;
};

function updateQueryParams(key, value) {
  const url = new URL(window.location);
  url.searchParams.set(key, value);
  window.history.replaceState({}, '', url);
}
// Levertijd "Vandaag Besteld Morgen In Huis": what the shops show for a product
// we have in our own stock (BE products/stock.py DELIVERY_FROM_OWN_STOCK).
const OWN_STOCK_DELIVERY = '0';

// The backend's price rule (products/models.py): a piece costs at least
// PRICE_MARGIN times its cost price, a bundle that less its volume discount.
const PRICE_MARGIN = 1.71;
const BUNDLE_PRICE_FACTORS: Record<string, number> = {
  package: 0.95,
  box: 0.9,
  pallet_layer: 0.85,
  pallet_full: 0.8,
};

// Prices are typed in whole cents: the lowest whole-cent price at or above the floor.
function lowestPriceInCents(priceCost: number, unit?: string) {
  return Math.ceil(minimumPricePerPiece(priceCost, unit) * 100 - 1e-6) / 100;
}

function priceMarginForUnit(unit?: string) {
  return Number((PRICE_MARGIN * (BUNDLE_PRICE_FACTORS[unit || ''] ?? 1)).toFixed(4));
}

// Cut off at four decimals, like the backend's minimum_price_per_piece.
function minimumPricePerPiece(priceCost: number, unit?: string) {
  if (!priceCost || priceCost <= 0) return 0;
  return Math.floor(priceCost * priceMarginForUnit(unit) * 10000 + 1e-6) / 10000;
}

export default function ProductNewEditForm({ id, headerActions }: Props) {
  const { product: currentProduct } = useGetProduct(id || undefined);
  const { user } = useAuthContext();

  const router = useRouter();
  const location = useLocation();
  const isNewProduct = location?.pathname?.includes('/new');
  let activeAction = '';
  const [results, setResults] = useState({
    orientationName: '',
    totalItemNumber: 0,
    totalWeight: 0,
    totalVolume: 0,
  });

  // Now you can access query parameters from the location object
  const queryParams = new URLSearchParams(location.search);
  const tab = Number(queryParams.get('tab') || 0);
  const [openLightBox, setOpenLightBox] = useState(false);
  const [lightBoxSlides, setLightBoxSlides] = useState();

  // The edit log is no longer part of the product payload, so the backend
  // reports the last stock count itself; the log loads on request from the
  // history card.
  const lastPhysicalCheckDate = currentProduct?.last_physical_check_date || null;

  // Orders behind the stock counters (number_in_pakbon etc.), keyed by counter field
  const [stockReservations, setStockReservations] = useState<Record<string, any[]>>({});

  useEffect(() => {
    if (!currentProduct?.id || currentProduct?.is_variant) return;
    axiosInstance
      .get('/orders/stock-reservations/', { params: { product_id: currentProduct.id } })
      .then((response) => setStockReservations(response.data?.reservations || {}))
      .catch((error) => console.error('Error fetching stock reservations:', error));
  }, [currentProduct?.id, currentProduct?.is_variant]);

  const renderReservations = (field: string) => {
    const orders = stockReservations[field];
    if (!orders?.length) return undefined;
    return orders.map((order, index) => (
      <span key={order.id}>
        {index > 0 && ', '}
        <Link
          href={paths.dashboard.order.details(order.id)}
          target="_blank"
          rel="noreferrer"
          sx={{ pointerEvents: 'auto', textDecoration: 'underline', color: 'violet' }}
        >
          {`#${order.snelstart_order_number || order.id}${order.customer ? ` ${order.customer}` : ''} (${order.quantity})`}
        </Link>
      </span>
    ));
  };

  const handleLightBoxSlides = useCallback((images) => {
    if (images.length) {
      setOpenLightBox(true);
      const slides = images.map((img) => ({
        src: `${IMAGE_FOLDER_PATH}${img}`,
      }));
      setLightBoxSlides(slides);
    }
  }, []);
  const mdUp = useResponsive('up', 'md');
  const { t, onChangeLang } = useTranslate();
  const theme = useTheme();

  const { enqueueSnackbar } = useSnackbar();
  const [activeTab, setActiveTab] = useState(tab || 0);

  const [openGooglePricesDialog, setOpenGooglePricesDialog] = useState(false);
  const [googlePrices, setGooglePrices] = useState<any[]>([]);
  const [isFetchingPrices, setIsFetchingPrices] = useState(false);

  const fetchGooglePrices = async () => {
    const ean = getValues('ean') || currentProduct?.ean || '';
    const title = getValues('title') || currentProduct?.title || '';
    
    const searchQuery = `${title} ${ean}`.trim();
    
    if (!searchQuery) {
      enqueueSnackbar('No Title or EAN available for this product', { variant: 'error' });
      return;
    }
    
    setOpenGooglePricesDialog(true);
    setIsFetchingPrices(true);
    setGooglePrices([]);
    try {
      const response = await axiosInstance.get(`/google-prices/?q=${encodeURIComponent(searchQuery)}`);
      if (response.data.results && response.data.results.length > 0) {
        setGooglePrices(response.data.results);
      } else {
        setGooglePrices([]);
        enqueueSnackbar('No prices found or blocked by Google', { variant: 'warning' });
      }
    } catch (error) {
      console.error(error);
      enqueueSnackbar('Error fetching prices from Google', { variant: 'error' });
      setGooglePrices([]);
    } finally {
      setIsFetchingPrices(false);
    }
  };

  const [openDialogCategory, setOpenDialogCategory] = useState(false);
  const [isBrandEdit, setBrandEdit] = useState(false);
  const [isUnitEdit, setUnitEdit] = useState(false);
  const [isDeleteConfirmDialogOpen, setDeleteConfirmDialogOpen] = useState(false);
  const [brandList, setBrandList] = useState([]);
  const [supplierList, setSupplierList] = useState([]);
  const [variantListforPallet, setVariantListforPallet] = useState([]);
  const [parentProduct, setParentProduct] = useState({});
  const [isSupplierEdit, setSupplierEdit] = useState(false);
  // Supplier offers from the Leveranciers card; with any, the default supplier is automatic.
  const [supplierOffers, setSupplierOffers] = useState<IProductSupplier[]>([]);
  const autoSupplier = cheapestOffer(supplierOffers);
  const parent_price_per_piece = Number(currentProduct?.parent_price_per_piece || 0);
  const [pendingChanges, setPendingChanges] = useState([]);
  const canToggle = allowedEmails.includes(user?.email);
  const [isGeneratingSeo, setIsGeneratingSeo] = useState(false);

  useEffect(() => {
    if (tab) {
      setActiveTab(tab);
    }
  }, [tab]);

  const getParentProduct = async () => {
    try {
      const response = await axiosInstance.get(`/products/${currentProduct?.parent_product}/?nocache=true`);
      console.log('Parent product data:', response?.data);
      setParentProduct(response?.data);
      // Update stock values after parent product is loaded
      if (currentProduct?.is_variant) {
        setValue(
          'free_stock',
          Math.floor(Number(response?.data?.free_stock || 0) / Number(currentProduct?.quantity_per_unit))
        );
        setValue(
          'min_stock_value',
          Math.floor(Number(response?.data?.min_stock_value || 0) / Number(currentProduct?.quantity_per_unit))
        );
        setValue(
          'max_stock_at_rack',
          Math.floor(Number(response?.data?.max_stock_at_rack || 0) / Number(currentProduct?.quantity_per_unit))
        );
        setValue(
          'overall_stock',
          Math.floor(Number(response?.data?.overall_stock || 0) / Number(currentProduct?.quantity_per_unit))
        );
        setValue(
          'sell_count',
          Math.floor(Number(response?.data?.sell_count || 0) / Number(currentProduct?.quantity_per_unit))
        );
      }
    } catch (error) {
      console.error('Error fetching parent product:', error);
      setParentProduct({});
    }
  };

  useEffect(() => {
    if (currentProduct?.parent_product) {
      getParentProduct();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProduct?.parent_product]);

  const getAllSuppliers = async () => {
    const { data } = await axiosInstance.get(`/suppliers/?limit=3000&offset=0&data=${random(1, 1000000000)}`);
    setSupplierList(data.results || []);
  };
  const getAllBrands = async () => {
    const { data } = await axiosInstance.get(`/brands/?limit=3000&offset=0&data=${random(1, 1000000000)}`);
    setBrandList(data.results || []);
  };

  const DELIVERY_CHOICES = [
    { value: '0', label: t('delivery_choice_0') },
    { value: '1', label: t('delivery_choice_1') },
    { value: '2', label: t('delivery_choice_2') },
    { value: '3', label: t('delivery_choice_3') },
  ];

  const NewProductSchema = Yup.object().shape({
    title: Yup.string().required(t('required')),
    unit: Yup.string().required(t('required')),
    price_per_piece: Yup.number()
      .when(['price_cost', 'unit', 'is_variant'], ([price_cost, unit, is_variant], schema) => {
        // A bundle's price is locked here: the backend derives it from the
        // parent and raises it to the floor on save, so don't block the save.
        if (is_variant) return schema;
        const minimum = minimumPricePerPiece(Number(price_cost), unit);
        // Prices are typed in whole cents, so name the lowest whole-cent price
        // (cost 1.85 -> floor 3.1635 -> type 3,17).
        const lowestCents = lowestPriceInCents(Number(price_cost), unit);
        return minimum > 0
          ? schema.min(
            minimum,
            `Prijs per stuk moet minstens ${String(priceMarginForUnit(unit)).replace('.', ',')}x de kostprijs zijn: minimaal € ${lowestCents.toFixed(2).replace('.', ',')}`
          )
          : schema;
      })
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        function isTwoDecimals(value) {
          if (value === undefined || value === null) return true;
          if (this.parent?.is_variant) return true;
          // The backend derives the price from the cost price with 4 decimals
          // (cost 1.85 x 1.71 = 3.1635); keeping that saved price is fine.
          const savedPrice = Number(currentProduct?.price_per_piece);
          if (Number.isFinite(savedPrice) && Math.abs(Number(value) - savedPrice) < 1e-9) return true;
          const stringValue = value.toString();
          const decimalPlaces = stringValue.split('.')[1]?.length || 0;
          return decimalPlaces <= 2;
        }
      ),
    quantity_per_unit: Yup.number().required(t('required')).min(0.1, t('Moet groter zijn dan 0')),
    variant_discount: Yup.number().test(
      'is-decimal',
      t('Max. 2 decimal places'),
      (value) =>
        value === undefined || value === null || /^-?[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
    ),
    price_per_unit: Yup.number()
      .required(t('required'))
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    price_consumers: Yup.number()
      .required(t('required'))
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    price_cost: Yup.number()
      .required(t('required'))
      .test(
        'is-decimal',
        t('Max. 4 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,4})?$/.test(value.toString())
      ),
    vat: Yup.number().required(t('required')),

    // overall_stock: Yup.number().required(t('required')),
    // free_stock: Yup.number().required(t('required')),
    // ordered_in_progress_stock: Yup.number().required(t('required')),

    // number_in_order: Yup.number().required(t('required')),
    // number_in_offer: Yup.number().required(t('required')),
    // number_in_pakbon: Yup.number().required(t('required')),
    // number_in_confirmation: Yup.number().required(t('required')),
    // number_in_werkbon: Yup.number().required(t('required')),
    // number_in_other: Yup.number().required(t('required')),

    // order_unit_amount: Yup.number().required(t('required')),
    // min_order_amount: Yup.number().required(t('required')),
    // min_stock_value: Yup.number().required(t('required')),
    // max_stock_at_rack: Yup.number().required(t('required')),

    // stock_at_supplier: Yup.number().required(t('required')),

    // max_order_allowed_per_unit: Yup.number().required(t('required')),

    // sell_count: Yup.number().required(t('required')),

    size_x_value: Yup.string()
      .nullable()
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    size_y_value: Yup.string()
      .nullable()
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    liter: Yup.string()
      .nullable()
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    liter_unit: Yup.string().nullable(),

    size_z_value: Yup.string()
      .nullable()
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    size_unit: Yup.string().nullable(),
    unit_in_pallet:
      ['pallet_full', 'pallet_layer'].includes(currentProduct?.unit) &&
      Yup.string().required(t('required')),
    weight: Yup.number()
      .nullable()
      .test(
        'is-decimal',
        t('Max. 2 decimale posities'),
        (value) =>
          value === undefined || value === null || /^[0-9]+(\.[0-9]{1,2})?$/.test(value.toString())
      ),
    weight_unit: Yup.string().nullable(),
    volume_unit: Yup.string().nullable(),
    volume: Yup.string().nullable(),
    // pallet_full_total_number: Yup.number().required(t('required')),
    // pallet_layer_total_number: Yup.number().required(t('required')),

    inhoud_number: Yup.number().required(t('required')),
    meta_title: Yup.string().max(250, t('Max. 250 karakters')),
    meta_description: Yup.string().max(250, t('Max. 250 karakters')),
    meta_keywords: Yup.string().max(250, t('Max. 250 karakters')),
  });

  const defaultValues = useMemo(
    () => ({
      is_variant: currentProduct?.is_variant,
      unit: currentProduct?.unit,
      color: currentProduct?.color || '',
      size: currentProduct?.size?.replace(/%/g, ' ') || '',
      variants: currentProduct?.variants,
      title: currentProduct?.title || '',
      title_long: currentProduct?.title_long || '',
      parent_product: currentProduct?.parent_product || '',
      min_price_to_sell: currentProduct?.min_price_to_sell || '',
      ean: currentProduct?.ean || '',
      article_code: currentProduct?.article_code || '',
      sku: currentProduct?.sku || '',
      hs_code: currentProduct?.hs_code || '',
      chip: currentProduct?.chip || '',
      supplier_article_code: currentProduct?.supplier_article_code || '',
      categories: currentProduct?.categories || [],
      brand: currentProduct?.brand || null,
      supplier: currentProduct?.supplier || null,
      images: currentProduct?.images || [],
      quantity_per_unit: currentProduct?.quantity_per_unit || 1,
      variant_discount: currentProduct?.variant_discount || 0,
      price_per_piece: currentProduct?.price_per_piece || 0,
      price_per_unit: currentProduct?.price_per_unit,
      price_consumers: currentProduct?.price_consumers ? roundUp(currentProduct.price_consumers) : 0,
      price_cost: currentProduct?.price_cost || 0,
      vat: Number(currentProduct?.vat || 0),
      expiry_date: currentProduct?.expiry_date || null,
      unit_in_pallet: currentProduct?.unit_in_pallet || '',
      has_no_expiry_date: !currentProduct?.expiry_date,
      comm_channel_after_out_of_stock: currentProduct?.comm_channel_after_out_of_stock || 'all',

      overall_stock: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.overall_stock || 0) / Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.overall_stock || 0, // # Huidege Voorraad
      free_stock: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.free_stock || 0) / Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.free_stock || 0, // # Vrije Voorraad
      ordered_in_progress_stock: currentProduct?.ordered_in_progress_stock || 0, // # Voorraad Aantal in bestelling

      number_in_order: currentProduct?.number_in_order || 0, // Aantal in order
      number_in_offer: currentProduct?.number_in_offer || 0, // Aantal in offerte
      number_in_pakbon: currentProduct?.number_in_pakbon || 0, // Aantal in pakbon
      number_in_confirmation: currentProduct?.number_in_confirmation || 0, // Aantal in bevestiging
      number_in_werkbon: currentProduct?.number_in_werkbon || 0, //  Aantal in werkbon
      number_in_other: currentProduct?.number_in_other || 0, // Aantal in anders
      order_unit_amount: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.order_unit_amount || 0) /
          Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.order_unit_amount || 0, // minimumvoorraad
      min_order_amount: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.min_order_amount || 0) / Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.min_order_amount || 0, // minimumvoorraad
      min_stock_value: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.min_stock_value || 0) / Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.min_stock_value || 0, // minimumvoorraad
      max_stock_at_rack: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.max_stock_at_rack || 0) /
          Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.max_stock_at_rack || 0, // Geweenste voorraad
      // stock_check: currentProduct?.stock_check || false, // voorraadcontrole

      stock_at_supplier: currentProduct?.stock_at_supplier || 0,
      location: currentProduct?.location || '',
      extra_location: currentProduct?.extra_location || '',
      location_stock: currentProduct?.location_stock || 0,
      extra_location_stock: currentProduct?.extra_location_stock || 0,
      /* stock_alert_value: currentProduct?.stock_alert_value || '',
      stock_alert: currentProduct?.stock_alert || false,
      stock_disable_when_sold_out: currentProduct?.stock_disable_when_sold_out || false,
      */
      max_order_allowed_per_unit: currentProduct?.max_order_allowed_per_unit || 0, // max verkoopaantal
      delivery_time: currentProduct?.delivery_time || '',
      important_information: currentProduct?.important_information || '',
      extra_etiket_nl: currentProduct?.is_variant
        ? parentProduct?.extra_etiket_nl
        : currentProduct?.extra_etiket_nl || '',
      extra_etiket_fr: currentProduct?.is_variant
        ? parentProduct?.extra_etiket_fr
        : currentProduct?.extra_etiket_fr || '',
      languages_on_item_package:
        typeof currentProduct?.languages_on_item_package === 'string'
          ? currentProduct.languages_on_item_package.split('/')
          : currentProduct?.languages_on_item_package || [],
      sell_count: currentProduct?.is_variant
        ? Math.floor(
          Number(parentProduct?.sell_count || 0) / Number(currentProduct?.quantity_per_unit)
        )
        : currentProduct?.sell_count || 0,
      is_only_for_logged_in_user: currentProduct?.is_only_for_logged_in_user || false,
      is_used: currentProduct?.is_used || false,
      is_regular: currentProduct?.is_regular ?? true,
      is_featured: currentProduct?.is_featured || false,
      is_only_for_export: currentProduct?.is_only_for_export || false,
      // is_only_for_B2B: currentProduct?.is_only_for_B2B || false,
      is_listed_on_marktplaats: currentProduct?.is_listed_on_marktplaats || false,
      is_listed_on_2dehands: currentProduct?.is_listed_on_2dehands || false,
      has_electronic_barcode: currentProduct?.has_electronic_barcode || false,
      alternative_eans: currentProduct?.alternative_eans || [],
      size_x_value: currentProduct?.size_x_value || 0,
      size_y_value: currentProduct?.size_y_value || 0,
      pallet_x_value: 120,
      pallet_y_value: 80,
      pallet_z_value: 144,
      pallet_max_weight_value: 400,
      liter: currentProduct?.liter || 0,
      liter_unit: currentProduct?.liter_unit || '',
      is_clearance: currentProduct?.is_clearance || false,
      sell_first: currentProduct?.sell_first || false,
      is_party_sale: currentProduct?.is_party_sale || false,
      sell_from_supplier: currentProduct?.sell_from_supplier || false,
      ean_to_follow_stock: currentProduct?.ean_to_follow_stock || '',
      is_follow_stock_with_ean: !!currentProduct?.ean_to_follow_stock || false,
      is_taken_from_another_package: currentProduct?.is_taken_from_another_package || false,
      is_taken_from_another_package_ean: currentProduct?.is_taken_from_another_package_ean || '',
      size_z_value: currentProduct?.size_z_value || 0,
      size_unit: currentProduct?.size_unit || '',
      weight: currentProduct?.weight || 0,
      weight_unit: currentProduct?.weight_unit || '',
      volume_unit: currentProduct?.volume_unit || '',
      volume: currentProduct?.volume || '',
      pallet_full_total_number: currentProduct?.pallet_full_total_number || 0,
      pallet_layer_total_number: currentProduct?.pallet_layer_total_number || 0,
      is_brief_box: currentProduct?.is_brief_box ?? false,
      meta_title: currentProduct?.meta_title || '',
      meta_description: currentProduct?.meta_description || '',
      meta_keywords: currentProduct?.meta_keywords || '',
      description: currentProduct?.description || '',
      description_long: currentProduct?.description_long || '',
      url: currentProduct?.url || '',
      is_visible_particular: currentProduct?.is_visible_particular,
      is_visible_B2B: currentProduct?.is_visible_B2B,

      inhoud_number: currentProduct?.inhoud_number || 1,
      inhoud_unit: currentProduct?.inhoud_unit || '',
      inhoud_price: currentProduct?.inhoud_price || 0,
    }),
    [currentProduct, parentProduct]
  );
  const methods = useForm({
    resolver: yupResolver(NewProductSchema),
    defaultValues,
    mode: 'onBlur',
  });

  const {
    reset,
    watch,
    setValue,
    handleSubmit,
    getValues,
    formState: { isSubmitting, isDirty, errors, ...rest2 },
    control,
    ...rest
  } = methods;
  
  const { fields: eanFields, append: appendEan, remove: removeEan } = useFieldArray({
    control,
    name: 'alternative_eans'
  });

  const values = watch();
  // A unit in our own stock (a bundle: counted in its parent's pieces, see
  // getParentProduct) is "Vandaag Besteld Morgen In Huis" in the shops.
  const inOwnStock = Number(values.free_stock) > 0;
  const levertijdWithoutStock =
    values.delivery_time && values.delivery_time !== OWN_STOCK_DELIVERY
      ? DELIVERY_CHOICES.find((option) => option.value === values.delivery_time)?.label
      : undefined;
  console.log('🚀 ~ ProductNewEditForm ~ errors:', errors);

  const handleEmptyNumbers = (event) => {
    const { value } = event.target;
    if (value === '' || value === null) {
      setValue(event.target.name, 0);
    }
  };

  // What a failed save left behind. Read when a product is opened, so the
  // notice does not pop up on the form the values are still in.
  const [draft, setDraft] = useState(() => readProductDraft());
  const draftIsThisProduct = isDraftOfProduct(draft, id);

  useEffect(() => {
    dropLegacyProductDraft();
    setDraft(readProductDraft());
  }, [id]);

  let draftMessage = '';
  if (draft) {
    const when = draft.savedAt ? ` (${format(new Date(draft.savedAt), 'dd-MM-yyyy HH:mm')})` : '';
    if (draftIsThisProduct && draft.productId) {
      draftMessage = `Dit product heeft nog wijzigingen die niet zijn opgeslagen${when}. Klik op Verdergaan om ermee verder te gaan, of op Wissen om ze te verwijderen.`;
    } else {
      const what = draft.productId ? 'een product' : 'een nieuw product';
      const name = draft.title ? `: ${draft.title}` : '';
      const goOn = draftIsThisProduct
        ? 'om ermee verder te gaan'
        : 'om het te openen en ermee verder te gaan';
      draftMessage = `Er is nog ${what} dat niet is opgeslagen${name}${when}. Klik op Verdergaan ${goOn}, of op Wissen om de niet-opgeslagen gegevens te verwijderen.`;
    }
  }

  const handleResumeDraft = () => {
    if (!draft) return;
    if (draftIsThisProduct) {
      methods.reset(draft.data);
      setDraft(null);
      return;
    }
    // The draft belongs to another product: open that one and load it there.
    const draftPath = draft.productId
      ? paths.dashboard.product.edit(draft.productId)
      : paths.dashboard.product.new;
    window.location.assign(`${draftPath}?${RESUME_PARAM}=1`);
  };

  const handleDiscardDraft = () => {
    clearProductDraft();
    setDraft(null);
  };

  const getVariants = async () => {
    try {
      if (currentProduct?.variants?.length) {
        const variantPromises = currentProduct.variants.map(async (item: any) => {
          try {
            const { data } = await axiosInstance.get(`/products/${item.id}/?nocache=true`);
            return data;
          } catch (error) {
            console.error(`Error fetching variant ${item.id}:`, error);
            // Handle the error as needed (e.g., show an error message)
            return null; // Return null for this variant
          }
        });

        const variantList = await Promise.all(variantPromises);
        const filteredVariants = variantList.filter((variant) => variant !== null);
        setVariantListforPallet(filteredVariants);
      }
    } catch (error) {
      console.error('Error fetching variants:', error);
    }
  };

  useEffect(() => {
    if (['pallet_full', 'pallet_layer'].includes(currentProduct?.unit)) getVariants();
  }, [currentProduct?.variants?.length]);

  useEffect(() => {
    const calculateVolume = () => {
      const size_unit = watch('size_unit');
      const weightUnit = watch('weight_unit');
      const sizeX = convertSizeToCm(parseFloat(watch('size_x_value') || 0), size_unit);
      const sizeY = convertSizeToCm(parseFloat(watch('size_y_value') || 0), watch('size_unit'));
      const sizeZ = convertSizeToCm(parseFloat(watch('size_z_value') || 0), watch('size_unit'));
      const weight = convertWeightToKg(parseFloat(watch('weight') || 0), weightUnit);

      let calculatedVolume = 0;
      let isBriefBox = true;

      // Calculate volume in cm³ first
      if (size_unit === 'mm') {
        calculatedVolume = (sizeX * sizeY * sizeZ) / 1000; // mm³ to cm³
        isBriefBox =
          sizeX <= 264 &&
          sizeY <= 380 &&
          sizeZ <= 32 &&
          (weightUnit === 'kg' ? weight <= 1 : weight <= 1000);
      } else if (size_unit === 'cm') {
        calculatedVolume = sizeX * sizeY * sizeZ; // cm³
        isBriefBox =
          sizeX <= 26.4 &&
          sizeY <= 38 &&
          sizeZ <= 3.2 &&
          (weightUnit === 'kg' ? weight <= 1 : weight <= 1000);
      } else if (size_unit === 'm') {
        calculatedVolume = sizeX * sizeY * sizeZ * 1e6; // m³ to cm³
        isBriefBox =
          sizeX <= 0.264 &&
          sizeY <= 0.38 &&
          sizeZ <= 0.32 &&
          (weightUnit === 'kg' ? weight <= 1 : weight <= 1000);
      }

      // Convert volume to m³
      const volumeInM3 = calculatedVolume / 1e6; // cm³ to m³

      if (!['pallet_full', 'pallet_layer'].includes(currentProduct?.unit))
        setValue('volume', volumeInM3); // Setting the calculated volume in m³
      if (!['pallet_full', 'pallet_layer'].includes(currentProduct?.unit))
        setValue('volume_unit', 'm³'); // Volume unit is always m³
      if (!['pallet_full', 'pallet_layer'].includes(currentProduct?.unit))
        setValue('is_brief_box', isBriefBox); // Setting is_brief_box based on size and weight
    };
    calculateVolume();
  }, [
    watch('size_unit'),
    watch('size_x_value'),
    watch('size_y_value'),
    watch('size_z_value'),
    watch('weight'),
    watch('weight_unit'),
  ]);

  useEffect(() => {
    const calculateVolume = () => {
      const unitInPallet = getValues('unit_in_pallet');
      const productInPallet = variantListforPallet?.find((item) => item.unit === unitInPallet);
      if (!productInPallet) {
        setResults({
          orientationName: '',
          totalItemNumber: 0,
          totalWeight: 0,
          totalVolume: 0,
        });
        return;
      }
      const size_unit = productInPallet?.size_unit;
      const weightUnit = productInPallet?.weight_unit;
      const sizeX = convertSizeToCm(parseFloat(productInPallet?.size_x_value || 0), size_unit);
      const sizeY = convertSizeToCm(
        parseFloat(productInPallet?.size_y_value || 0),
        watch('size_unit')
      );
      const sizeZ = convertSizeToCm(
        parseFloat(productInPallet?.size_z_value || 0),
        watch('size_unit')
      );
      const weight = convertWeightToKg(parseFloat(productInPallet?.weight || 0), weightUnit);

      // Calculate the volume in m³
      const volumeInCm3 = sizeX * sizeY * sizeZ; // volume in cm³
      const volumeInM3 = volumeInCm3 / 1_000_000; // converting to m³

      const orientations = [
        { name: 'Normaal', x: sizeX, y: sizeY, z: sizeZ },
        { name: 'Zijkant', x: sizeY, y: sizeX, z: sizeZ },
      ];

      // Find the maximum number of items for both single layer and full pallet
      let max_items_single_layer = 0;
      let best_orientation_single_layer = '';
      let max_items_full_pallet = 0;
      let best_orientation_full_pallet = '';
      const tmpResult = {
        orientationName: '',
        totalItemNumber: 0,
        totalWeight: 0,
        totalVolume: 0,
      };

      orientations.forEach((orientation) => {
        const items_per_layer_x = Math.floor(watch('pallet_x_value') / orientation.x);
        const items_per_layer_y = Math.floor(watch('pallet_y_value') / orientation.y);
        const items_per_layer = items_per_layer_x * items_per_layer_y;

        // Calculation for a single layer
        const total_items_single_layer = items_per_layer;
        const total_weight_single_layer = total_items_single_layer * weight;

        // Check if the single layer weight is within the pallet's max weight capacity
        if (total_weight_single_layer <= watch('pallet_max_weight_value')) {
          tmpResult.orientationName = orientation.name;
          tmpResult.totalItemNumber = total_items_single_layer;
          tmpResult.totalWeight = total_weight_single_layer;
          tmpResult.totalVolume = total_items_single_layer * volumeInM3; // Volume of products on pallet

          // Update best orientation if the current one allows more items per layer
          if (total_items_single_layer > max_items_single_layer) {
            max_items_single_layer = total_items_single_layer;
            best_orientation_single_layer = orientation.name;
          }
        }

        if (getValues('unit') === 'pallet_full') {
          // Calculation for a full pallet (multilayer)
          const layers_by_height = Math.floor(watch('pallet_z_value') / orientation.z);

          // Maximum number of layers that can fit based on weight capacity
          const max_layers_by_weight = Math.floor(
            watch('pallet_max_weight_value') / (items_per_layer * weight)
          );

          // Determine the feasible number of layers considering both height and weight constraints
          const layers = Math.min(layers_by_height, max_layers_by_weight);

          const total_items_full_pallet = items_per_layer * layers;
          const total_weight_full_pallet = total_items_full_pallet * weight;

          // Check if the total weight of the full pallet does not exceed the pallet's max weight
          if (total_weight_full_pallet <= watch('pallet_max_weight_value')) {
            tmpResult.orientationName = orientation.name;
            tmpResult.totalItemNumber = total_items_full_pallet;
            tmpResult.totalWeight = total_weight_full_pallet;
            tmpResult.totalVolume = total_items_full_pallet * volumeInM3; // Volume of products on pallet

            // Update the best orientation if the current one allows more items for the full pallet
            if (total_items_full_pallet > max_items_full_pallet) {
              max_items_full_pallet = total_items_full_pallet;
              best_orientation_full_pallet = orientation.name;
            }
          }
        }
      });
      setValue('size_unit', 'cm');
      setValue('size_x_value', watch('pallet_x_value'));
      setValue('size_y_value', watch('pallet_y_value'));
      setValue('size_z_value', watch('pallet_z_value'));
      setValue('volume', tmpResult.totalVolume.toFixed(3));
      setValue('volume_unit', 'm³');
      setValue('weight', tmpResult.totalWeight.toFixed(2));
      setValue('weight_unit', 'kg');
      setValue('pallet_full_total_number', tmpResult.totalItemNumber);
      setValue('pallet_layer_total_number', tmpResult.totalItemNumber);
      setValue('quantity_per_unit', productInPallet?.quantity_per_unit * tmpResult.totalItemNumber);

      setResults(tmpResult);
    };

    calculateVolume();
  }, [
    watch('pallet_x_value'),
    watch('pallet_y_value'),
    watch('pallet_z_value'),
    watch('pallet_max_weight_value'),
    watch('unit_in_pallet'),
  ]);

  // useEffect(() => {
  //   setValue('meta_title', `${watch('title')} EAN:${watch('ean')}`);
  //   setValue('meta_description', `${watch('title_long')} EAN:${watch('ean')}`);
  // }, [watch('title'), watch('title_long'), watch('ean')]);

  useEffect(() => {
    setValue(
      'price_per_unit',
      roundUp(Number(watch('quantity_per_unit')) * Number(getValues('price_per_piece')))
    );
    setValue(
      'inhoud_price',
      (
        (Number(watch('quantity_per_unit') || 1) * Number(getValues('price_per_piece') || 0)) /
        Number(getValues('inhoud_number') || 1)
      ).toFixed(4)
    );
    setValue(
      'price_consumers',
      roundUp(Number(watch('quantity_per_unit')) * Number(getValues('price_per_piece')) * getRandomMarkup())
    );
    setValue(
      'max_order_allowed_per_unit',
      Math.round(
        Number(parentProduct?.max_order_allowed_per_unit || 0) / Number(watch('quantity_per_unit'))
      )
    );
    if (currentProduct?.is_variant) {
      setValue(
        'free_stock',
        Math.floor(Number(parentProduct?.free_stock || 0) / Number(watch('quantity_per_unit')))
      );
      setValue(
        'min_stock_value',
        Math.floor(Number(parentProduct?.min_stock_value || 0) / Number(watch('quantity_per_unit')))
      );
      setValue(
        'max_stock_at_rack',
        Math.floor(
          Number(parentProduct?.max_stock_at_rack || 0) / Number(watch('quantity_per_unit'))
        )
      );
      setValue(
        'overall_stock',
        Math.floor(Number(parentProduct?.overall_stock || 0) / Number(watch('quantity_per_unit')))
      );
      setValue(
        'sell_count',
        Math.floor(Number(parentProduct?.sell_count || 0) / Number(watch('quantity_per_unit')))
      );
    }
  }, [watch('quantity_per_unit')]);


  const [isImageGalleryOpen, setImageGalleryOpen] = useState(false);
  console.log('getValues', getValues());

  useEffect(() => {
    if (currentProduct?.id) {
      reset(defaultValues);
    }
  }, [currentProduct, reset]);

  // "Verdergaan" on another product's page lands here with ?concept=1: load
  // the draft once the product's own values are in the form.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(RESUME_PARAM)) return;
    if (id && !currentProduct?.id) return;
    const saved = readProductDraft();
    if (saved && isDraftOfProduct(saved, id)) {
      reset(saved.data);
      setDraft(null);
    }
    url.searchParams.delete(RESUME_PARAM);
    window.history.replaceState({}, '', url);
  }, [id, currentProduct?.id, reset]);

  const handleFormSubmit = () => {
    // Check for errors
    if (Object.keys(errors).length > 0) {
      // Display each validation error as a toast
      Object.values(errors).forEach((error) => {
        enqueueSnackbar({ variant: 'error', message: error?.message });
      });
      return;
    }

    // Verify the overall stock formula
    const formValues = getValues();
    const calculatedOverallStock = (
      Number(formValues.free_stock || 0) +
      Number(formValues.number_in_order || 0) +
      Number(formValues.number_in_offer || 0) +
      Number(formValues.number_in_pakbon || 0) +
      Number(formValues.number_in_confirmation || 0) +
      Number(formValues.number_in_werkbon || 0) +
      Number(formValues.number_in_other || 0)
    );

    if (!currentProduct?.is_variant && Number(formValues.free_stock || 0) > 0 && calculatedOverallStock !== Number(formValues.overall_stock)) {
      enqueueSnackbar({
        variant: 'error',
        message: `Totale voorraad (${formValues.overall_stock}) komt niet overeen met de som van de voorraadcomponenten (${calculatedOverallStock}). Corrigeer de waarden.`
      });
      return;
    }

    onSubmit();
  };

  const onSubmit = handleSubmit(async (data) => {
    console.log('handleSubmit data', data);
    saveProductDraft(currentProduct?.id, data);
    try {
      const ex_date = data.expiry_date ? format(new Date(data.expiry_date), 'yyyy-MM-dd') : null;
      data.expiry_date = ex_date;
      data.tags = [];
      data.brand = typeof data.brand === 'object' ? data.brand?.id : data.brand;
      data.supplier = typeof data.supplier === 'object' ? data.supplier?.id : data.supplier;
      // Categories are objects when they come from the API and plain ids when
      // they come back from the locally saved draft.
      data.categories = (data?.categories || []).map((item) =>
        item && typeof item === 'object' ? item.id : item
      );
      data.order_unit_amount = data.order_unit_amount || 0;
      data.min_order_amount = data.min_order_amount || 0;
      data.price_per_piece_vat = (
        Number(data?.price_per_piece || 0) *
        (1 + Number(data?.vat || 0) / 100)
      ).toFixed(2);
      data.price_per_unit_vat = (
        Number(data?.price_per_unit || 0) *
        (1 + Number(data?.vat || 0) / 100)
      ).toFixed(2);

      // Track changes for history
      let changes = [];
      if (currentProduct?.id) {
        const customMessages = {
          title: (oldValue, newValue) => `Titel gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          title_long: (oldValue, newValue) => `Lange titel gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          price_per_piece: (oldValue, newValue) => `Prijs per stuk gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          price_per_unit: (oldValue, newValue) => `Prijs per eenheid gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          price_cost: (oldValue, newValue) => `Kostprijs gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          price_consumers: (oldValue, newValue) => `Consumentenprijs gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          overall_stock: (oldValue, newValue) => `Totale voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          free_stock: (oldValue, newValue) => `Vrije voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          location: (oldValue, newValue) => `Locatie gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          extra_location: (oldValue, newValue) => `Extra locatie gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          ean: (oldValue, newValue) => `EAN gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          sku: (oldValue, newValue) => `SKU gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          article_code: (oldValue, newValue) => `Artikelcode gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          supplier: (oldValue, newValue) => {
            const oldId = typeof oldValue === 'object' ? oldValue?.id : oldValue;
            const newId = typeof newValue === 'object' ? newValue?.id : newValue;
            return `Leverancier gewijzigd van "${oldId}" naar "${newId}" door ${user?.email}`;
          },
          brand: (oldValue, newValue) => {
            const oldId = typeof oldValue === 'object' ? oldValue?.id : oldValue;
            const newId = typeof newValue === 'object' ? newValue?.id : newValue;
            return `Merk gewijzigd van "${oldId}" naar "${newId}" door ${user?.email}`;
          },
          quantity_per_unit: (oldValue, newValue) => `Aantal per eenheid gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          vat: (oldValue, newValue) => `BTW percentage gewijzigd van ${oldValue}% naar ${newValue}% door ${user?.email}`,
          unit: (oldValue, newValue) => `Eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          color: (oldValue, newValue) => `Kleur gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          size: (oldValue, newValue) => `Maat gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          variants: (oldValue, newValue) => `Varianten gewijzigd door ${user?.email}`,
          parent_product: (oldValue, newValue) => `Hoofdproduct gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          min_price_to_sell: (oldValue, newValue) => `Minimale verkoopprijs gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          hs_code: (oldValue, newValue) => `HS-code gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          chip: (oldValue, newValue) => `Chip gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          supplier_article_code: (oldValue, newValue) => `Leveranciersartikelcode gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          categories: (oldValue, newValue) => `Categorieën gewijzigd door ${user?.email}`,
          images: (oldValue, newValue) => `Afbeeldingen gewijzigd door ${user?.email}`,
          variant_discount: (oldValue, newValue) => `Variantkorting gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          expiry_date: (oldValue, newValue) => `Vervaldatum gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          unit_in_pallet: (oldValue, newValue) => `Eenheid in pallet gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          comm_channel_after_out_of_stock: (oldValue, newValue) => `Communicatie na uitverkocht gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          ordered_in_progress_stock: (oldValue, newValue) => `Besteld in voortgang voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_order: (oldValue, newValue) => `Aantal in order gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_offer: (oldValue, newValue) => `Aantal in offerte gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_pakbon: (oldValue, newValue) => `Aantal in pakbon gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_confirmation: (oldValue, newValue) => `Aantal in bevestiging gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_werkbon: (oldValue, newValue) => `Aantal in werkbon gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          number_in_other: (oldValue, newValue) => `Aantal in anders gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          order_unit_amount: (oldValue, newValue) => `Order eenheidsaantal gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          min_order_amount: (oldValue, newValue) => `Minimale orderhoeveelheid gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          min_stock_value: (oldValue, newValue) => `Minimale voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          max_stock_at_rack: (oldValue, newValue) => `Max voorraad in rek gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          stock_at_supplier: (oldValue, newValue) => `Voorraad bij leverancier gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          location_stock: (oldValue, newValue) => `Locatie voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          extra_location_stock: (oldValue, newValue) => `Extra locatie voorraad gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          max_order_allowed_per_unit: (oldValue, newValue) => `Maximaal toegestaan per eenheid gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          delivery_time: (oldValue, newValue) => `Levertijd gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          important_information: (oldValue, newValue) => `Belangrijke info gewijzigd door ${user?.email}`,
          extra_etiket_nl: (oldValue, newValue) => `Extra etiket NL gewijzigd door ${user?.email}`,
          extra_etiket_fr: (oldValue, newValue) => `Extra etiket FR gewijzigd door ${user?.email}`,
          languages_on_item_package: (oldValue, newValue) => `Talen op verpakking gewijzigd door ${user?.email}`,
          sell_count: (oldValue, newValue) => `Verkocht aantal gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_only_for_logged_in_user: (oldValue, newValue) => `Alleen voor ingelogde gebruikers gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_used: (oldValue, newValue) => `Gebruikt gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_regular: (oldValue, newValue) => `Regulier gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_featured: (oldValue, newValue) => `Uitgelicht gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_only_for_export: (oldValue, newValue) => `Alleen voor export gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_listed_on_marktplaats: (oldValue, newValue) => `Marktplaats status gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_listed_on_2dehands: (oldValue, newValue) => `2dehands status gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          has_electronic_barcode: (oldValue, newValue) => `Elektronische barcode gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          size_x_value: (oldValue, newValue) => `Maat X gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          size_y_value: (oldValue, newValue) => `Maat Y gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_x_value: (oldValue, newValue) => `Pallet X gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_y_value: (oldValue, newValue) => `Pallet Y gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_z_value: (oldValue, newValue) => `Pallet Z gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_max_weight_value: (oldValue, newValue) => `Pallet max gewicht gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          liter: (oldValue, newValue) => `Liter gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          liter_unit: (oldValue, newValue) => `Liter eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          is_clearance: (oldValue, newValue) => `Opruiming gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          sell_first: (oldValue, newValue) => `Verkoop eerst gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_party_sale: (oldValue, newValue) => `Partijverkoop gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          sell_from_supplier: (oldValue, newValue) => `Verkoop van leverancier gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          ean_to_follow_stock: (oldValue, newValue) => `EAN voor voorraad volgen gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          is_follow_stock_with_ean: (oldValue, newValue) => `Voorraad volgen met EAN gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_taken_from_another_package: (oldValue, newValue) => `Uit ander pakket gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_taken_from_another_package_ean: (oldValue, newValue) => `Uit ander pakket EAN gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          size_z_value: (oldValue, newValue) => `Maat Z gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          size_unit: (oldValue, newValue) => `Maat eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          weight: (oldValue, newValue) => `Gewicht gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          weight_unit: (oldValue, newValue) => `Gewicht eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          volume_unit: (oldValue, newValue) => `Volume eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          volume: (oldValue, newValue) => `Volume gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_full_total_number: (oldValue, newValue) => `Pallet vol totaal aantal gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          pallet_layer_total_number: (oldValue, newValue) => `Pallet laag totaal aantal gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_brief_box: (oldValue, newValue) => `Briefbox gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          meta_title: (oldValue, newValue) => `Meta titel gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          meta_description: (oldValue, newValue) => `Meta beschrijving gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          meta_keywords: (oldValue, newValue) => `Meta keywords gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          description: (oldValue, newValue) => `Beschrijving gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          description_long: (oldValue, newValue) => `Lange beschrijving gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          url: (oldValue, newValue) => `URL gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          is_visible_particular: (oldValue, newValue) => `Zichtbaar voor particulier gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          is_visible_B2B: (oldValue, newValue) => `Zichtbaar voor B2B gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          inhoud_number: (oldValue, newValue) => `Inhoud aantal gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
          inhoud_unit: (oldValue, newValue) => `Inhoud eenheid gewijzigd van "${oldValue}" naar "${newValue}" door ${user?.email}`,
          inhoud_price: (oldValue, newValue) => `Inhoud prijs gewijzigd van ${oldValue} naar ${newValue} door ${user?.email}`,
        };
        const fields = [
          'title', 'title_long', 'price_per_piece', 'price_per_unit', 'price_cost', 'price_consumers', 'overall_stock', 'free_stock', 'location', 'extra_location', 'ean', 'sku', 'article_code', 'supplier',
          'brand', 'quantity_per_unit', 'vat', 'unit', 'color', 'size', 'variants', 'parent_product', 'min_price_to_sell', 'hs_code', 'chip', 'supplier_article_code', 'categories', 'images', 'variant_discount', 'expiry_date', 'unit_in_pallet', 'comm_channel_after_out_of_stock',
          'ordered_in_progress_stock', 'number_in_order', 'number_in_offer', 'number_in_pakbon', 'number_in_confirmation', 'number_in_werkbon', 'number_in_other', 'order_unit_amount', 'min_order_amount', 'min_stock_value', 'max_stock_at_rack', 'stock_at_supplier', 'location_stock',
          'extra_location_stock', 'max_order_allowed_per_unit', 'delivery_time', 'important_information', 'extra_etiket_nl', 'extra_etiket_fr', 'languages_on_item_package', 'sell_count', 'is_only_for_logged_in_user', 'is_used', 'is_regular', 'is_featured', 'is_only_for_export', 'is_listed_on_marktplaats',
          'is_listed_on_2dehands', 'has_electronic_barcode', 'alternative_eans', 'size_x_value', 'size_y_value', 'pallet_x_value', 'pallet_y_value', 'pallet_z_value', 'pallet_max_weight_value', 'liter', 'liter_unit', 'is_clearance', 'sell_first', 'is_party_sale',
          'sell_from_supplier', 'ean_to_follow_stock', 'is_follow_stock_with_ean', 'is_taken_from_another_package', 'is_taken_from_another_package_ean', 'size_z_value', 'size_unit', 'weight', 'weight_unit', 'volume_unit', 'volume', 'pallet_full_total_number', 'pallet_layer_total_number', 'is_brief_box', 'meta_title',
          'meta_description', 'meta_keywords', 'url', 'is_visible_particular', 'is_visible_B2B', 'inhoud_number', 'inhoud_unit', 'inhoud_price', 'description', 'description_long'
        ];
        fields.forEach((key) => {
          if (!customMessages[key]) return;
          const oldValue = currentProduct[key];
          const newValue = data[key];
          let changed = false;
          if ((oldValue === null && newValue === '') || (oldValue === '' && newValue === null)) {
            changed = false;
          } else if (Array.isArray(oldValue) && Array.isArray(newValue)) {
            changed = JSON.stringify(oldValue) !== JSON.stringify(newValue);
          } else if (key === 'supplier' || key === 'brand') {
            const oldId = typeof oldValue === 'object' ? oldValue?.id : oldValue;
            const newId = typeof newValue === 'object' ? newValue?.id : newValue;
            changed = String(oldId ?? '') !== String(newId ?? '');
          } else if (typeof oldValue === 'object' && typeof newValue === 'object') {
            changed = JSON.stringify(oldValue) !== JSON.stringify(newValue);
          } else {
            const oldIsNumeric = (typeof oldValue === 'number') || (typeof oldValue === 'string' && oldValue.trim() !== '' && !Number.isNaN(Number(oldValue)));
            const newIsNumeric = (typeof newValue === 'number') || (typeof newValue === 'string' && newValue.trim() !== '' && !Number.isNaN(Number(newValue)));
            if (oldIsNumeric && newIsNumeric) {
              changed = Number(oldValue) !== Number(newValue);
            } else {
              changed = oldValue !== newValue;
            }
          }
          if (changed) {
            let message = customMessages[key](oldValue, newValue);
            changes.push({ field: key, oldValue, newValue, message });
          }
        });
      } else {
        changes = [{ field: 'create', oldValue: '', newValue: '', message: `Product aangemaakt door ${user?.email}` }];
      }
      setPendingChanges(changes);

      // Add history entry if there are changes. Only the new entry is sent:
      // the form never loads the stored log, so it must not send one back.
      if (changes.length > 0) {
        data.history_append = [
          {
            date: new Date(),
            event: changes.map(change => change.message).join(', '),
          },
        ];
      }
      delete data.history;

      let response;
      if (currentProduct?.id) {
        response = await axiosInstance.put(`/products/${currentProduct.id}/`, data);
      } else {
        response = await axiosInstance.post('/products/', data);
      }
      const responseData = response.data;
      // The response expands sibling_products into objects and this form never
      // edits that relation, so it is kept out of the form state: sending it
      // back on the next save is rejected ("Expected pk value, received dict").
      const formValues = { ...responseData };
      delete formValues.sibling_products;
      methods.reset(formValues);
      clearProductDraft();
      setDraft(null);
      enqueueSnackbar(currentProduct ? t('update_success') : t('create_success'));

      if (activeAction === 'save_stay') {
        window.location.reload();
      } else if (activeAction === 'save_back') {
        if (currentProduct?.is_variant) {
          router.push(`/dashboard/product/${currentProduct?.parent_product}/edit?tab=1`);
          window.location.reload();
        } else router.back();
      }
    } catch (error) {
      console.log('error', error);
      if (error.response && error.response.data && error.response.data.errors) {
        const errorMessages = Object.values(error.response.data.errors).flat();
        errorMessages?.forEach((errorMessage) => {
          console.error(errorMessage);
          enqueueSnackbar({ variant: 'error', message: errorMessage });
        });
      } else if (typeof error === 'object') {
        const errorMessages = Object.entries(error);
        if (errorMessages.length) {
          errorMessages.forEach(([fieldName, errors]) => {
            if (Array.isArray(errors)) {
              errors.forEach((errorMsg) => {
                enqueueSnackbar({
                  variant: 'error',
                  message: `${t(fieldName)}: ${errorMsg}`,
                });
              });
            } else {
              enqueueSnackbar({
                variant: 'error',
                message: `${t(fieldName)}: ${errors}`,
              });
            }
          });
        } else {
          console.error('An unexpected error occurred:', error);
          enqueueSnackbar({ variant: 'error', message: JSON.stringify(error) });
        }
      }
    }
  });

  const handleDeleteProduct = useCallback(
    async (id: string) => {
      try {
        const { data } = await axiosInstance.delete(`/products/${id}/`);
        enqueueSnackbar(t('delete_success'));
        router.push(paths.dashboard.product.root);
      } catch (error) {
        enqueueSnackbar({ variant: 'error', message: JSON.stringify(error) });
      }
    },
    [enqueueSnackbar, router, t]
  );

  const handleImportFromSnelstart = async ({ id, onlyStock = false }) => {
    try {
      const response = await axiosInstance.get(`/snelstart/?id=${id}`);
      const snelProduct = response?.data?.[0] || {};
      const currentValues = getValues();

      const valuesToSet = onlyStock
        ? {
          ...currentValues,
          overall_stock: currentValues.overall_stock || snelProduct?.technischeVoorraad || 0,
          free_stock: currentValues.free_stock || snelProduct?.vrijeVoorraad || 0,
        }
        : {
          ...currentValues,
          title: currentValues.title || snelProduct?.omschrijving || '',
          title_long: currentValues.title_long ||
            snelProduct?.extraVelden?.find((v) => v.naam === 'ExtraOmschrijvingLang')?.waarde ||
            snelProduct?.omschrijving ||
            '',

          min_price_to_sell: currentValues.min_price_to_sell || snelProduct?.verkoopprijs || 0,
          ean: currentValues.ean || snelProduct?.artikelcode || '',
          sku: currentValues.sku || snelProduct?.artikelcode || '',
          supplier_article_code: currentValues.supplier_article_code ||
            snelProduct?.extraVelden?.find((v) => v.naam === 'ArtikelnummerLeverancier')?.waarde || '',
          brand: currentValues.brand ||
            brandList.find(
              (item) =>
                item.name === snelProduct?.extraVelden?.find((v) => v.naam === 'Merk')?.waarde
            ) ||
            currentProduct?.brand ||
            null,
          supplier: currentValues.supplier ||
            supplierList.find(
              (item) =>
                item.name ===
                snelProduct?.extraVelden?.find(
                  (v) =>
                    (v.naam === 'Leverancier1' && v.waarde !== null) ||
                    (v.naam === 'Leverancier2' && v.waarde !== null) ||
                    (v.naam === 'Leverancier3' && v.waarde !== null) ||
                    (v.naam === 'Leverancier4' && v.waarde !== null) ||
                    (v.naam === 'Leverancier5' && v.waarde !== null)
                )?.waarde
            ) ||
            currentProduct?.supplier ||
            null,

          quantity_per_unit: currentValues.quantity_per_unit || Number(
            snelProduct?.extraVelden?.find((v) => v.naam === 'Aantal voor web')?.waarde || 0
          ),
          price_per_piece: currentValues.price_per_piece || snelProduct?.verkoopprijs || 0,
          price_per_unit: currentValues.price_per_unit || snelProduct?.verkoopprijs || 0,
          price_consumers: currentValues.price_consumers || Number(
            snelProduct?.extraVelden?.find((v) => v.naam === 'ConsumentenPrijs')?.waarde || 0
          ),
          price_cost: currentValues.price_cost || snelProduct?.inkoopprijs || 0,
          overall_stock: currentValues.overall_stock || snelProduct?.technischeVoorraad || 0,
          free_stock: currentValues.free_stock || snelProduct?.vrijeVoorraad || 0,
          location: currentValues.location || snelProduct?.extraVelden?.find((v) => v.naam === 'Locatie')?.waarde || '',
          extra_location: currentValues.extra_location ||
            snelProduct?.extraVelden?.find((v) => v.naam === 'Extra Locatie')?.waarde || '',
          languages_on_item_package: currentValues.languages_on_item_package ||
            snelProduct?.extraVelden?.find((v) => v.naam === 'WelkeTaal')?.waarde?.split('/') ||
            [],
        };

      reset(valuesToSet);
    } catch (error) {
      enqueueSnackbar({ variant: 'error', message: JSON.stringify(error) });
    }
  };

  const tabCount = (count?: number) =>
    typeof count === 'number' ? <Label sx={{ ml: 1 }}>{count}</Label> : undefined;

  const renderTabs = (
    <Tabs
      value={activeTab}
      onChange={(event, value) => {
        setActiveTab(Number(value));
        updateQueryParams('tab', Number(value));
      }}
      variant="scrollable"
      scrollButtons="auto"
      sx={{
        px: 2.5,
        boxShadow: (th) => `inset 0 2px 0 0 ${alpha(th.palette.grey[500], 0.08)}`,
      }}
    >
      <Tab value={0} label={t('main_product')} />
      <Tab
        iconPosition="end"
        value={1}
        label={t('bundles')}
        icon={tabCount(currentProduct?.variants?.length)}
        disabled={!currentProduct}
      />
      <Tab
        iconPosition="end"
        value={2}
        label={t('variants')}
        icon={tabCount(currentProduct?.sibling_products?.length)}
        disabled={!currentProduct}
      />
    </Tabs>
  );

  const handleBrandEditClick = () => {
    getAllBrands();
    setBrandEdit(true);
  };
  const handleSupplierEditClick = () => {
    getAllSuppliers();
    setSupplierEdit(true);
  };
  const renderDetails = (
    <Grid xs={12} id="sec-basis" sx={SECTION_SX}>
      <Card>
        <CardHeader
          title={t('basic_information')}
          sx={HEADER_WRAP_SX}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:import-linear" />}
              onClick={() => handleImportFromSnelstart({ id: getValues('article_code') })}
            >
              Importeren uit Snelstart
            </Button>
          }
        />
        {draft && (
          <Alert severity="info" sx={{ mx: 3, mt: 2, '& .MuiAlert-message': { flexGrow: 1 } }}>
            {/* The buttons sit under the text on narrow screens, where an action
                slot beside it would squeeze the text into a few letters a line. */}
            <Stack
              direction={{ xs: 'column', lg: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'flex-start', lg: 'center' }}
              justifyContent="space-between"
            >
              <Box>{draftMessage}</Box>
              <Stack direction="row" spacing={1} flexShrink={0}>
                <Button color="inherit" size="small" variant="outlined" onClick={handleResumeDraft}>
                  Verdergaan
                </Button>
                <Button color="inherit" size="small" onClick={handleDiscardDraft}>
                  Wissen
                </Button>
              </Stack>
            </Stack>
          </Alert>
        )}


        <Stack spacing={1} sx={{ p: 3 }}>
          {/* <RHFTextField name="parent_product" label={t('parent_product')} /> */}
          <Box
            columnGap={2}
            rowGap={2}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
              lg: 'repeat(4, 1fr)',
            }}
          >
            <RHFTextField name="article_code" label={t('article_code')} labelColor="violet" />
            <RHFTextField name="ean" label={t('ean')} labelColor="violet" />
            <RHFTextField name="sku" label={t('sku')} />
            <RHFTextField name="hs_code" label={t('hs_code')} />

            {isUnitEdit ? (
              <RHFSelect name="unit" label={t('unit')} labelColor="violet">
                <MenuItem value="piece">{t('piece')}</MenuItem>
                <MenuItem value="rol">{t('rol')}</MenuItem>
                <MenuItem value="set">{t('set')}</MenuItem>
                <MenuItem value="zak">{t('zak')}</MenuItem>
                <MenuItem value="fles">{t('fles')}</MenuItem>
                <MenuItem value="pot">{t('pot')}</MenuItem>
                {(parentProduct?.id) && (
                  <>
                    <MenuItem value="package">{t('package')}</MenuItem>
                    <MenuItem value="box">{t('box')}</MenuItem>
                    <MenuItem value="pallet_layer">{t('pallet_layer')}</MenuItem>
                    <MenuItem value="pallet_full">{t('pallet_full')}</MenuItem>
                  </>
                )}
              </RHFSelect>
            ) : (
              <Box>
                <Typography variant="caption" sx={{ display: 'block', color: 'violet' }}>
                  {t('unit')}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="subtitle2">
                    {getValues('unit') ? t(getValues('unit')) : '—'}
                  </Typography>
                  <Button size="small" onClick={() => setUnitEdit(true)}>
                    {t('edit')}
                  </Button>
                </Stack>
              </Box>
            )}

            <RHFSelect
              name="color"
              label={t('color')}
              disabled={parentProduct?.id && !parentProduct?.color}
            >
              <MenuItem key="none" value="">
                <ListItemIcon>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      backgroundColor: 'transparent',
                      borderRadius: 0.5,
                      border: '1px solid #ccc'
                    }}
                  />
                </ListItemIcon>
                {t('None')}
              </MenuItem>
              {[
                "aliceblue", "antiquewhite", "aqua", "aquamarine", "azure", "beige", "bisque", "black", "blanchedalmond",
                "blue", "blueviolet", "brown", "burlywood", "cadetblue", "chartreuse", "chocolate", "coral", "cornflowerblue",
                "cornsilk", "crimson", "cyan", "darkblue", "darkcyan", "darkgoldenrod", "darkgray", "darkgreen", "darkkhaki",
                "darkmagenta", "darkolivegreen", "darkorange", "darkorchid", "darkred", "darksalmon", "darkseagreen",
                "darkslateblue", "darkslategray", "darkturquoise", "darkviolet", "deeppink", "deepskyblue", "dimgray",
                "dodgerblue", "firebrick", "floralwhite", "forestgreen", "fuchsia", "gainsboro", "ghostwhite", "gold",
                "goldenrod", "gray", "green", "greenyellow", "honeydew", "hotpink", "indianred", "indigo", "ivory", "khaki",
                "lavender", "lavenderblush", "lawngreen", "lemonchiffon", "lightblue", "lightcoral", "lightcyan",
                "lightgoldenrodyellow", "lightgray", "lightgreen", "lightpink", "lightsalmon", "lightseagreen", "lightskyblue",
                "lightslategray", "lightsteelblue", "lightyellow", "lime", "limegreen", "linen", "magenta", "maroon",
                "mediumaquamarine", "mediumblue", "mediumorchid", "mediumpurple", "mediumseagreen", "mediumslateblue",
                "mediumspringgreen", "mediumturquoise", "mediumvioletred", "midnightblue", "mintcream", "mistyrose", "moccasin",
                "navajowhite", "navy", "oldlace", "olive", "olivedrab", "orange", "orangered", "orchid", "palegoldenrod",
                "palegreen", "paleturquoise", "palevioletred", "papayawhip", "peachpuff", "peru", "pink", "plum", "powderblue",
                "purple", "red", "rosybrown", "royalblue", "saddlebrown", "salmon", "sandybrown", "seagreen", "seashell",
                "sienna", "silver", "skyblue", "slateblue", "slategray", "snow", "springgreen", "steelblue", "tan", "teal",
                "thistle", "tomato", "turquoise", "violet", "wheat", "white", "whitesmoke", "yellow", "yellowgreen", "mix"
              ].map(color => (
                <MenuItem key={color} value={color}>
                  <ListItemIcon>
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        backgroundColor: color,
                        borderRadius: 0.5,
                        border: '1px solid #ccc'
                      }}
                    />
                  </ListItemIcon>
                  {t(color)}
                </MenuItem>
              ))}
            </RHFSelect>



            <RHFTextField name="size" label={t('option')} />
          </Box>
          {getValues('article_code') ? (
            <a
              href={`https://www.google.com/search?q=${getValues('article_code')}`}
              target="_blank"
              rel="noreferrer"
              style={{
                textDecoration: 'underline',
                cursor: 'pointer',
                maxWidth: 'fit-content',
              }}
            >
              Zoek op Google
            </a>
          ) : null}
        </Stack>
      </Card>
    </Grid>
  );


  const renderDetails2 = (
    <Grid xs={12} id="sec-merk" sx={SECTION_SX}>
      <Card>
        <CardHeader
          title={
            <>
              Merk & leverancier
              <IconButton
                onClick={() => {
                  getAllSuppliers();
                  getAllBrands();
                }}
              >
                <Iconify icon="eva:refresh-fill" />
              </IconButton>
            </>
          }
        />
        <Stack spacing={2} sx={{ p: 3 }}>
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
              md: 'repeat(2, 1fr)',
            }}
          >
            {isBrandEdit ? (
              <RHFAutocomplete
                name="brand"
                placeholder={t('brand')}
                options={[
                  { id: 'create_brand', name: t('create_brand') },
                  ...(brandList || []).map((item) => ({ id: item.id, name: item.name })),
                ]}
                getOptionLabel={(option) =>
                  option.id === 'create_brand'
                    ? ''
                    : brandList.find((item) => item.id === option.id)?.name || ''
                }
                renderOption={(props, option) => (
                  <li {...props} key={option.id}>
                    {option.id === 'create_brand' ? (
                      <a target="_blank" href="/dashboard/brand/new">
                        {option.name}
                      </a>
                    ) : (
                      option.name
                    )}
                  </li>
                )}
                noOptionsText={<span>{t('geen_resultaten')}</span>}
              />
            ) : (
              <Box>
                <Typography variant="caption" sx={{ display: 'block', color: 'violet' }}>
                  {t('brand')}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={1}>
                  {currentProduct?.brand?.id ? (
                    <Link
                      href={paths.dashboard.brand.edit(currentProduct?.brand?.id)}
                      target="_blank"
                      rel="noreferrer"
                      variant="subtitle2"
                      color="inherit"
                    >
                      {getValues('brand')?.name || '-'}
                    </Link>
                  ) : (
                    <Typography variant="subtitle2" sx={{ color: 'text.disabled' }}>
                      —
                    </Typography>
                  )}
                  <Button size="small" onClick={handleBrandEditClick}>
                    {t('edit')}
                  </Button>
                </Stack>
              </Box>
            )}

            {autoSupplier ? (
              <Box>
                <Typography variant="caption" sx={{ display: 'block', color: 'violet' }}>
                  {t('supplier')}
                </Typography>
                <Link
                  href={paths.dashboard.supplier.edit(String(autoSupplier.supplier))}
                  target="_blank"
                  rel="noreferrer"
                  variant="subtitle2"
                  color="inherit"
                >
                  {`${autoSupplier.supplier_detail.supplier_code || ''}-${autoSupplier.supplier_detail.name}`}
                </Link>
                <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
                  Automatisch: goedkoopste leverancier (zie Leveranciers)
                </Typography>
              </Box>
            ) : isSupplierEdit ? (
              <RHFAutocomplete
                name="supplier"
                placeholder={t('supplier')}
                options={[
                  { id: 'create_supplier', name: t('create_supplier') },
                  ...(supplierList || []).map((item) => ({ id: item.id, name: item.name })),
                ]}
                getOptionLabel={(option) =>
                  option.id === 'create_supplier'
                    ? ''
                    : supplierList.find((item) => item.id === option.id)?.name || ''
                }
                renderOption={(props, option) => (
                  <li {...props} key={option.id}>
                    {option.id === 'create_supplier' ? (
                      <a target="_blank" href="/dashboard/supplier/new">
                        {option.name}
                      </a>
                    ) : (
                      option.name
                    )}
                  </li>
                )}
                noOptionsText={<span>{t('geen_resultaten')}</span>}
              />
            ) : (
              <Box>
                <Typography variant="caption" sx={{ display: 'block', color: 'violet' }}>
                  {t('supplier')}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={1}>
                  {currentProduct?.supplier?.id ? (
                    <Link
                      href={paths.dashboard.supplier.edit(currentProduct?.supplier?.id)}
                      target="_blank"
                      rel="noreferrer"
                      variant="subtitle2"
                      color="inherit"
                    >
                      {`${getValues('supplier')?.supplier_code || ''}-${getValues('supplier')?.name || ''}`}
                    </Link>
                  ) : (
                    <Typography variant="subtitle2" sx={{ color: 'text.disabled' }}>
                      —
                    </Typography>
                  )}
                  <Button size="small" onClick={handleSupplierEditClick}>
                    {t('edit')}
                  </Button>
                </Stack>
              </Box>
            )}
          </Box>
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
            }}
          >
            <RHFTextField
              name="supplier_article_code"
              label={t('supplier_article_code')}
              labelColor="violet"
            />

            <RHFSwitch
              name="sell_from_supplier"
              labelPlacement="start"
              label={
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  {t('sell_from_supplier')}
                </Typography>
              }
              sx={{ mx: 0, width: 1, justifyContent: 'space-between' }}
            />
          </Box>
        </Stack>
      </Card>
    </Grid>
  );

  const handleSelectImage = (urlList = []) => {
    const imageList = getValues('images') || [];

    const elementsToAdd = [];
    urlList.forEach((element) => {
      if (!imageList?.includes(element)) {
        elementsToAdd.push(element);
      }
    });
    setValue('images', [...imageList, ...elementsToAdd]);

    setImageGalleryOpen(false);
  };

  const handleDeleteImage = (image: string) => {
    // Function to delete an image from the list
    const imageList = getValues('images');
    const updatedImageList = imageList?.filter((item) => item !== image);
    setValue('images', updatedImageList);
  };

  const generateSeoData = async () => {
    try {
      setIsGeneratingSeo(true);
      const title = getValues('title') || '';
      const article_code = getValues('article_code') || '';
      const parent_title = parentProduct?.title || '';
      const description = getValues('description') || '';
      const description_long = getValues('description_long') || '';
      const meta_title = getValues('meta_title') || '';
      const meta_description = getValues('meta_description') || '';
      const meta_keywords = getValues('meta_keywords') || '';

      // Sir tarayiciya gitmesin diye OpenRouter cagrisi SUNUCU tarafinda yapilir.
      // Prompt artik backend'de kuruluyor; buradan sadece urun alanlari gonderilir.
      const response = await axiosInstance.post('/ai/product-seo/', {
        title,
        article_code,
        parent_title,
        description,
        description_long,
        meta_title,
        meta_description,
        meta_keywords,
      });

      const parsed = response.data;
      if (parsed) {
        if (!description && parsed.description) setValue('description', parsed.description);
        if (!description_long && parsed.description_long) setValue('description_long', parsed.description_long);
        if (!meta_title && parsed.meta_title) setValue('meta_title', parsed.meta_title.substring(0, 250));
        if (!meta_description && parsed.meta_description) setValue('meta_description', parsed.meta_description.substring(0, 250));
        if (!meta_keywords && parsed.meta_keywords) setValue('meta_keywords', parsed.meta_keywords.substring(0, 250));
        enqueueSnackbar(t('seo_generated_successfully') || 'SEO data generated');
      }
    } catch (error) {
      console.error(error);
      enqueueSnackbar(t('seo_generation_failed') || 'SEO generation failed', { variant: 'error' });
    } finally {
      setIsGeneratingSeo(false);
    }
  };

  const metaCount = (name: 'meta_title' | 'meta_description' | 'meta_keywords') =>
    `${String(values[name] || '').length} / 250`;

  const renderDescription = (
    <Grid xs={12} id="sec-seo" sx={SECTION_SX}>
      <Card>
        <CardHeader
          title="Beschrijving & SEO"
          sx={HEADER_WRAP_SX}
          action={
            <LoadingButton
              size="small"
              variant="outlined"
              color="secondary"
              loading={isGeneratingSeo}
              onClick={generateSeoData}
              startIcon={<Iconify icon="mdi:magic" />}
            >
              Genereer met AI
            </LoadingButton>
          }
        />
        <Stack spacing={3} sx={{ p: 3 }}>
          <RHFTextField name="description" label={t('description') || 'Description'} multiline rows={3} />
          <RHFTextField name="description_long" label={t('description_long') || 'Long Description'} multiline rows={6} />
          <RHFTextField name="meta_title" label={t('meta_title')} inputProps={{ maxLength: 250 }} helperText={metaCount('meta_title')} />
          <RHFTextField name="meta_description" label={t('meta_description')} inputProps={{ maxLength: 250 }} helperText={metaCount('meta_description')} />
          <RHFTextField name="meta_keywords" label={t('meta_keywords')} inputProps={{ maxLength: 250 }} helperText={metaCount('meta_keywords')} />
        </Stack>
      </Card>
    </Grid>
  );

  const handleDragEnd = (result) => {
    if (!result.destination) return; // dropped outside the list

    const items = Array.from(getValues('images'));
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setValue('images', items);
  };
  const renderImages = (
    <Box>
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{ mb: 1 }}
      >
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {t('images')} — sleep om de volgorde te wijzigen; de eerste is de hoofdafbeelding
        </Typography>
        {getValues('article_code') ? (
          <Link
            href={`https://www.google.com/search?q=${getValues('article_code')}&tbm=isch`}
            target="_blank"
            rel="noreferrer"
            variant="caption"
            sx={{ fontWeight: 600 }}
          >
            Zoek afbeeldingen op Google ↗
          </Link>
        ) : null}
      </Stack>

      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="images" direction="horizontal">
          {(provided) => (
            <Box
              ref={provided.innerRef}
              {...provided.droppableProps}
              sx={{ display: 'flex', overflowX: 'auto', pb: 1 }}
            >
              {getValues('images')?.map((item, index) => (
                <Draggable key={item} draggableId={item} index={index}>
                  {(dragProvided, snapshot) => (
                    <Box
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      {...dragProvided.dragHandleProps}
                      sx={{
                        position: 'relative',
                        flex: '0 0 112px',
                        height: 112,
                        mr: 1.25,
                        borderRadius: 1.25,
                        overflow: 'hidden',
                        userSelect: 'none',
                        bgcolor: 'background.neutral',
                        border: (th) =>
                          `solid 1px ${index === 0 ? th.palette.primary.main : th.palette.divider}`,
                        ...(snapshot.isDragging && { boxShadow: (th) => th.customShadows.z8 }),
                      }}
                    >
                      <Box
                        component="img"
                        src={`${IMAGE_FOLDER_PATH}${item}`}
                        alt={`Preview ${index + 1}`}
                        onClick={() => handleLightBoxSlides(getValues('images'))}
                        sx={{ width: 1, height: 1, objectFit: 'contain', cursor: 'zoom-in' }}
                      />
                      {index === 0 ? (
                        <Label
                          variant="filled"
                          color="primary"
                          sx={{ position: 'absolute', left: 6, bottom: 6 }}
                        >
                          Hoofd
                        </Label>
                      ) : null}
                      <IconButton
                        size="small"
                        aria-label={`Afbeelding ${index + 1} verwijderen`}
                        onClick={() => handleDeleteImage(item)}
                        sx={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          color: 'error.main',
                          bgcolor: 'background.paper',
                          boxShadow: (th) => th.customShadows.z1,
                          '&:hover': { bgcolor: 'background.paper' },
                        }}
                      >
                        <Iconify icon="eva:close-fill" width={16} />
                      </IconButton>
                    </Box>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
              <Box
                component="button"
                type="button"
                onClick={() => setImageGalleryOpen(true)}
                sx={{
                  flex: '0 0 112px',
                  height: 112,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.5,
                  cursor: 'pointer',
                  borderRadius: 1.25,
                  bgcolor: 'background.paper',
                  color: 'primary.main',
                  typography: 'caption',
                  fontWeight: 600,
                  border: (th) => `dashed 1px ${th.palette.grey[500]}`,
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Iconify icon="mingcute:add-line" />
                {t('upload_images')}
              </Box>
            </Box>
          )}
        </Droppable>
      </DragDropContext>
      <Typography typography="caption" sx={{ color: 'error.main' }}>
        {(errors.images as any)?.message}
      </Typography>
    </Box>
  );

  const renderTitles = (
    <Grid xs={12} id="sec-titels" sx={SECTION_SX}>
      <Card>
        <CardHeader title="Titels & afbeeldingen" />
        <Stack spacing={2} sx={{ p: 3 }}>
          <RHFTextField name="title" label={t('product_title')} labelColor="violet" />
          <RHFTextField name="title_long" label={t('product_title_long')} labelColor="violet" />
          {renderImages}
        </Stack>
      </Card>
    </Grid>
  );

  const selectedCategories =
    (currentProduct?.id ? currentProduct?.categories : getValues('categories')) || [];

  const renderCategories = (
    <Grid xs={12} id="sec-categorie" sx={SECTION_SX}>
      <Card>
        <CardHeader
          title={t('categories')}
          sx={HEADER_WRAP_SX}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => setOpenDialogCategory(true)}
            >
              {t('select_category')}
            </Button>
          }
        />
        <Stack spacing={1} sx={{ p: 3 }}>
          {openDialogCategory && (
            <CategorySelector
              defaultSelectedCategories={getValues('categories')}
              open={openDialogCategory}
              onClose={() => setOpenDialogCategory(false)}
              onSave={(ct) => {
                if (currentProduct?.id) currentProduct.categories = ct;
                setValue('categories', ct);
                setOpenDialogCategory(false); // Close the dialog after saving
              }}
            />
          )}
          {selectedCategories.length ? (
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
              {selectedCategories.map((category, index) => (
                <Chip
                  key={index}
                  label={category?.name || `Category: ${category?.id ?? category}`}
                />
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Nog geen categorie gekozen.
            </Typography>
          )}
          <Typography typography="caption" sx={{ color: 'error.main' }}>
            {(errors?.categories as any)?.message}
          </Typography>
        </Stack>
      </Card>
    </Grid>
  );

  const pricePerPiece = Number(values.price_per_piece) || 0;
  const priceCost = Number(values.price_cost) || 0;
  const marginPct =
    pricePerPiece > 0 && priceCost > 0
      ? Math.round(((pricePerPiece - priceCost) / pricePerPiece) * 100)
      : null;
  // Same rule as the price_per_piece validation: at least 1.71x the cost price, less a bundle's discount.
  const marginTooLow = priceCost > 0 && pricePerPiece < minimumPricePerPiece(priceCost, values.unit);

  const renderPricing = (
    <Grid xs={12} id="sec-prijs" sx={SECTION_SX}>
      <Card>
        <CardHeader
          title={t('pricing')}
          sx={HEADER_WRAP_SX}
          action={
            <Button size="small" variant="outlined" color="inherit" onClick={fetchGooglePrices}>
              Andere prijzen
            </Button>
          }
        />

        <Stack spacing={2} sx={{ p: 3 }}>
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
              lg: 'repeat(4, 1fr)',
            }}
          >
            {getValues('is_variant') ? (
              <RHFTextField
                name="variant_discount"
                label={t('variant_discount')}
                placeholder="0.00"
                type="number"
                disabled
                value={getValues('variant_discount')}
                InputLabelProps={{ shrink: true }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Box component="span" sx={{ color: 'text.disabled' }}>
                        %
                      </Box>
                    </InputAdornment>
                  ),
                }}
              />
            ) : null}

            <RHFTextField
              name="quantity_per_unit"
              label={t('quantity_per_unit')}
              placeholder="0"
              type="number"
              value={getValues('quantity_per_unit')}
              onChange={(e) => {
                const value = e.target.value;
                setValue('quantity_per_unit', value);
                // setValue(
                //   'price_per_unit',
                //   roundUp(value * Number(getValues('price_per_piece')))
                // );
                // setValue(
                //   'inhoud_price',
                //   (
                //     (value * Number(getValues('price_per_piece') || 0)) /
                //     Number(getValues('inhoud_number') || 1)
                //   ).toFixed(4)
                // );
                // setValue(
                //   'price_consumers',
                //   roundUp(value * Number(getValues('price_per_piece')) * getRandomMarkup())
                // );
              }}
              InputLabelProps={{ shrink: true, sx: { color: 'violet!important' } }}
            />
            <RHFTextField
              name="price_cost"
              label={t('price_cost')}
              disabled={Boolean(currentProduct?.is_variant)}
              placeholder="0.00"
              type="number"
              value={getValues('price_cost')}
              onChange={(e) => {
                // Re-check right away so a fixed price clears its old error
                // (this onChange replaces the one react-hook-form would validate on).
                setValue(
                  'price_cost',
                  e.target.value !== '' ? Number(e.target.value) : e.target.value,
                  { shouldValidate: true }
                );
                setValue(
                  'variant_discount',
                  currentProduct?.is_variant
                    ? roundUp(
                      100 *
                      ((parent_price_per_piece -
                        (Number(e.target.value) +
                          (Number(e.target.value) *
                            Number(getValues('supplier')?.percentage_to_add)) /
                          100)) /
                        parent_price_per_piece)
                    )
                    : 0
                );
                setValue(
                  'price_per_piece',
                  roundUp(
                    Number(e.target.value) +
                    (Number(e.target.value) * Number(getValues('supplier')?.percentage_to_add)) /
                    100
                  )
                );
                setValue(
                  'price_per_unit',
                  roundUp(
                    Number(getValues('quantity_per_unit')) *
                    (Number(e.target.value) +
                      (Number(e.target.value) *
                        Number(getValues('supplier')?.percentage_to_add)) /
                      100)
                  )
                );
                setValue(
                  'price_consumers',
                  roundUp(
                    Number(getValues('quantity_per_unit')) *
                    (Number(e.target.value) +
                      (Number(e.target.value) *
                        Number(getValues('supplier')?.percentage_to_add)) /
                      100) *
                    getRandomMarkup()
                  )
                );
                setValue(
                  'inhoud_price',
                  (
                    (Number(getValues('quantity_per_unit') || 0) *
                      (Number(e.target.value) +
                        (Number(e.target.value) *
                          Number(getValues('supplier')?.percentage_to_add)) /
                        100)) /
                    Number(getValues('inhoud_number') || 1)
                  ).toFixed(4)
                );
              }}
              InputLabelProps={{ shrink: true, sx: { color: 'violet!important' } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box component="span" sx={{ color: 'text.disabled' }}>
                      €
                    </Box>
                  </InputAdornment>
                ),
              }}
            />
            <RHFTextField
              name="price_per_piece"
              label={t('price_per_piece')}
              disabled={Boolean(currentProduct?.is_variant)}
              helperText={
                // The floor the form enforces (1.71x the cost price), in whole
                // cents. A bundle's price is locked, so it gets no hint.
                !currentProduct?.is_variant && lowestPriceInCents(priceCost, values.unit as string) > 0 ? (
                  <FormHelperText sx={{ p: 0, m: -1 }}>
                    min: € {lowestPriceInCents(priceCost, values.unit as string).toFixed(2).replace('.', ',')}
                  </FormHelperText>
                ) : (
                  ''
                )
              }
              placeholder="0.00"
              type="number"
              value={getValues('price_per_piece')}
              onChange={(e) => {
                // Re-check right away so a fixed price clears its old error
                // (this onChange replaces the one react-hook-form would validate on).
                setValue(
                  'price_per_piece',
                  e.target.value !== '' ? Number(e.target.value) : e.target.value,
                  { shouldValidate: true }
                );
                setValue(
                  'variant_discount',
                  currentProduct?.is_variant
                    ? roundUp(
                      100 *
                      ((parent_price_per_piece - Number(e.target.value)) /
                        parent_price_per_piece)
                    )
                    : 0
                );
                setValue(
                  'price_per_unit',
                  roundUp(Number(e.target.value) * getValues('quantity_per_unit')) || 0
                );
                setValue(
                  'inhoud_price',
                  (
                    (Number(e.target.value) * Number(getValues('quantity_per_unit') || 0)) /
                    Number(getValues('inhoud_number') || 1)
                  ).toFixed(4)
                );
                setValue(
                  'price_consumers',
                  roundUp(Number(e.target.value) * getValues('quantity_per_unit') * getRandomMarkup()) || 0
                );
              }}
              InputLabelProps={{ shrink: true, sx: { color: 'violet!important' } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box component="span" sx={{ color: 'text.disabled' }}>
                      €
                    </Box>
                  </InputAdornment>
                ),
              }}
            />

            <RHFTextField
              name="price_per_unit"
              disabled
              label={`${t('price_per')} ${t(getValues('unit'))}`}
              placeholder="0.00"
              type="number"
              InputLabelProps={{ shrink: true }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box component="span" sx={{ color: 'text.disabled' }}>
                      €
                    </Box>
                  </InputAdornment>
                ),
              }}
            />
            <RHFTextField
              name="price_consumers"
              label={t('price_consumers')}
              placeholder="0.00"
              type="number"
              InputLabelProps={{ shrink: true }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box component="span" sx={{ color: 'text.disabled' }}>
                      €
                    </Box>
                  </InputAdornment>
                ),
              }}
            />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <RHFSelect name="vat" label={t('vat')} labelColor="violet">
                <MenuItem value="">--</MenuItem>
                <Divider sx={{ borderStyle: 'dashed' }} />
                <MenuItem value={0}>0</MenuItem>
                <MenuItem value={9}>9</MenuItem>
                <MenuItem value={21}>21</MenuItem>
              </RHFSelect>
            </Box>
          </Box>

          <Stack
            direction="row"
            flexWrap="wrap"
            sx={{
              borderRadius: 1.5,
              bgcolor: 'background.neutral',
              border: (th) => `solid 1px ${th.palette.divider}`,
              '& > div': { flex: '1 1 150px', px: 2, py: 1.5 },
            }}
          >
            <div>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Prijs incl. btw
              </Typography>
              <Typography variant="h6">
                {formatEuro(pricePerPiece * (1 + Number(values.vat || 0) / 100))}
              </Typography>
            </div>
            <div>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Marge
              </Typography>
              <Typography variant="h6" sx={{ color: marginTooLow ? 'error.main' : 'success.dark' }}>
                {marginPct === null ? '—' : `${marginPct}%`}
              </Typography>
            </div>
            <div>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Winst per stuk
              </Typography>
              <Typography variant="h6">
                {priceCost > 0 ? formatEuro(pricePerPiece - priceCost) : '—'}
              </Typography>
            </div>
          </Stack>

          {/* Dialog for Google Prices */}
          <Dialog open={openGooglePricesDialog} onClose={() => setOpenGooglePricesDialog(false)} maxWidth="sm" fullWidth>
            <DialogTitle>Internet Prijzen</DialogTitle>
            <DialogContent dividers>
              {isFetchingPrices ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                  <CircularProgress />
                </Box>
              ) : googlePrices.length > 0 ? (
                <List>
                  {googlePrices.map((item, index) => (
                    <ListItem key={index} divider component={item.link ? 'a' : 'div'} href={item.link} target="_blank" sx={{ textDecoration: 'none', color: 'inherit' }}>
                      <ListItemText 
                        primary={`€ ${item.price.toFixed(2).replace('.', ',')} - ${item.source}`} 
                        secondary={item.title} 
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" sx={{ p: 2 }}>
                  Geen prijzen gevonden.
                </Typography>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpenGooglePricesDialog(false)}>Sluiten</Button>
            </DialogActions>
          </Dialog>

          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
              md: 'repeat(3, 1fr)',
            }}
          >
            <RHFTextField
              name="inhoud_number"
              labelColor="violet"
              label={t('inhoud_number')}
              type="number"
              value={getValues('inhoud_number')}
              onChange={(e) => {
                setValue('inhoud_number', e.target.value);

                setValue(
                  'inhoud_price',
                  (Number(getValues('price_per_unit')) / Number(e.target.value || 1)).toFixed(4)
                );
              }}
            />
            <RHFSelect name="inhoud_unit" label={t('inhoud_unit')} labelColor="violet">
              <MenuItem value="piece">{t('piece')}</MenuItem>
              <MenuItem value="package">{t('package')}</MenuItem>
              <MenuItem value="rol">{t('rol')}</MenuItem>
              <MenuItem value="scoop">{t('scoop')}</MenuItem>
              <MenuItem value="vel">{t('vel')}</MenuItem>
              <MenuItem value="stok">{t('stok')}</MenuItem>
              <MenuItem value="ml">{t('ml')}</MenuItem>
              <MenuItem value="onderdeel">{t('onderdeel')}</MenuItem>
              <MenuItem value="gram">{t('gram')}</MenuItem>
              <MenuItem value="cm">{t('cm')}</MenuItem>
              <MenuItem value="paar">{t('paar')}</MenuItem>
              <MenuItem value="uur">{t('uur')}</MenuItem>
            </RHFSelect>
            <RHFTextField
              disabled
              name="inhoud_price"
              label={t('inhoud_price')}
              onBlur={handleEmptyNumbers}
              placeholder="0.0000"
              type="number"
              InputLabelProps={{ shrink: true }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box component="span" sx={{ color: 'text.disabled' }}>
                      €
                    </Box>
                  </InputAdornment>
                ),
              }}
            />
          </Box>
        </Stack>
      </Card>
    </Grid>
  );

  const renderProperties = (
    <>
    <Grid xs={12} id="sec-locatie" sx={SECTION_SX}>
      <Card>
        <CardHeader title="Locatie & bestelregels" />
        <Stack spacing={2} sx={{ p: 3 }}>
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
            }}
          >
            <RHFTextField name="location" label={t('location')} labelColor="violet" />
            <RHFTextField name="location_stock" label={t('location_stock')} labelColor="violet" />
            <RHFTextField name="extra_location" label={t('extra_location')} labelColor="violet" />
            <RHFTextField
              name="extra_location_stock"
              label={t('extra_location_stock')}
              labelColor="violet"
            />
            {/* In our own stock the shops show "Vandaag Besteld Morgen In Huis"
                whatever is chosen here (BE stock.current_delivery_time). The
                field keeps its own value: it counts again when the stock is sold. */}
            <RHFSelect
              name="delivery_time"
              label={t('delivery_time')}
              labelColor="violet"
              {...(inOwnStock && {
                value: OWN_STOCK_DELIVERY,
                disabled: true,
                helperText: levertijdWithoutStock
                  ? t('delivery_time_own_stock_else', { levertijd: levertijdWithoutStock })
                  : t('delivery_time_own_stock'),
              })}
            >
              <MenuItem value="">--</MenuItem>
              <Divider sx={{ borderStyle: 'dashed' }} />
              {DELIVERY_CHOICES.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </RHFSelect>
            <RHFTextField name="chip" label={t('chip')} />

            <RHFSelect
              name="comm_channel_after_out_of_stock"
              label={t('comm_channel_after_out_of_stock')}
            >
              <MenuItem value="">--</MenuItem>
              <Divider sx={{ borderStyle: 'dashed' }} />
              <MenuItem value="email">{t('email_only')}</MenuItem>
              <MenuItem value="whatsapp">{t('whatsapp_only')}</MenuItem>
              <MenuItem value="all">{t('all')}</MenuItem>
            </RHFSelect>

            <RHFTextField
              disabled={['box', 'pallet_full', 'pallet_layer'].includes(currentProduct?.unit)}
              name="max_order_allowed_per_unit"
              label={t('max_order_allowed_per_unit')}
              type="number"
              onBlur={handleEmptyNumbers}
            />

            <RHFTextField
              name="order_unit_amount"
              label={t('order_unit_amount')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              name="min_order_amount"
              label={t('min_order_amount')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              disabled={currentProduct?.is_variant}
              name="min_stock_value"
              label={t('min_stock_value')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              disabled={currentProduct?.is_variant}
              name="max_stock_at_rack"
              label={t('max_stock_at_rack')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <Box sx={{ gridColumn: '1 / -1' }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Alternatieve EANs</Typography>
              {eanFields.map((field, index) => (
                <Stack key={field.id} direction="row" spacing={2} sx={{ mb: 1 }}>
                  <RHFTextField name={`alternative_eans.${index}.ean`} label="EAN" />
                  <RHFTextField name={`alternative_eans.${index}.brand`} label="Brand" />
                  <Button color="error" onClick={() => removeEan(index)}>Verwijderen</Button>
                </Stack>
              ))}
              <Button size="small" variant="outlined" onClick={() => appendEan({ ean: '', brand: '' })}>
                + EAN Toevoegen
              </Button>
            </Box>

          </Box>
        </Stack>
      </Card>
    </Grid>
    <Grid xs={12} id="sec-eigenschappen" sx={SECTION_SX}>
      <Card>
        <CardHeader title="Eigenschappen" />
        <Stack spacing={2} sx={{ p: 3 }}>
          {FLAG_GROUPS.map((group) => (
            <Box key={group.title}>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                {group.title}
              </Typography>
              <Box
                columnGap={2}
                display="grid"
                gridTemplateColumns={{
                  xs: 'repeat(1, 1fr)',
                  sm: 'repeat(2, 1fr)',
                  xl: 'repeat(3, 1fr)',
                }}
              >
                {group.flags.map((flag) => (
                  <RHFCheckbox key={flag} name={flag} label={t(flag)} />
                ))}
              </Box>
            </Box>
          ))}
          <Divider sx={{ borderStyle: 'dashed' }} />
          <Box
            columnGap={2}
            rowGap={1}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
            }}
          >
            <CountrySelect
              label={t('languages_on_item_package')}
              placeholder={t('select_languages')}
              fullWidth
              multiple
              limitTags={2}
              value={getValues('languages_on_item_package') || []}
              onChange={(event, newValue) => setValue('languages_on_item_package', newValue)}
              options={countries?.map((option) => option.code).filter((code) => ['GB', 'NL', 'TR', 'DE', 'FR', 'ES', 'IT', 'PL'].includes(code)) || []}
              getOptionLabel={(option) => option}
            />
            {(!getValues('languages_on_item_package')?.includes('NL') ||
              getValues('extra_etiket_nl')) && (
                <>
                  <Typography variant="subtitle2">{t('extra_etiket_nl')}:</Typography>
                  <RHFEditor simple name="extra_etiket_nl" />
                </>
              )}
            {(!getValues('languages_on_item_package')?.includes('FR') ||
              getValues('extra_etiket_fr')) && (
                <>
                  <Typography variant="subtitle2">{t('extra_etiket_fr')}:</Typography>
                  <RHFEditor simple name="extra_etiket_fr" />
                </>
              )}
          </Box>
          <Divider sx={{ borderStyle: 'dashed' }} />
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
              md: 'repeat(2, 1fr)',
            }}
          >
            <RHFSwitch
              name="has_no_expiry_date"
              labelPlacement="start"
              label={
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  {t('has_no_expiry_date')}
                </Typography>
              }
              sx={{ mx: 0, width: 1, justifyContent: 'space-between', color: 'violet' }}
            />
            <DatePicker
              sx={{ pointerEvents: getValues('has_no_expiry_date') ? 'none' : 'auto' }}
              label={t('expiry_date')}
              value={
                getValues('has_no_expiry_date')
                  ? null
                  : getValues('expiry_date')
                    ? new Date(getValues('expiry_date'))
                    : new Date()
              }
              format="dd/MM/yyyy"
              onChange={(newValue) => setValue('expiry_date', newValue)}
            />
          </Box>
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
              md: 'repeat(2, 1fr)',
            }}
          >
            <RHFSwitch
              name="is_taken_from_another_package"
              labelPlacement="start"
              label={
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  {t('is_taken_from_another_package')}
                </Typography>
              }
              sx={{ mx: 0, width: 1, justifyContent: 'space-between', color: 'violet' }}
            />
            <RHFTextField
              sx={{ pointerEvents: getValues('is_taken_from_another_package') ? 'auto' : 'none' }}
              name="is_taken_from_another_package_ean"
              label={t('is_taken_from_another_package_ean')}
            />
          </Box>
          {/* <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(1, 1fr)',
              md: 'repeat(2, 1fr)',
            }}
          >
            <RHFSwitch
              name="is_follow_stock_with_ean"
              labelPlacement="start"
              label={
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  {t('is_follow_stock_with_ean')}
                </Typography>
              }
              sx={{ mx: 0, width: 1, justifyContent: 'space-between', color: 'violet' }}
            />
            <RHFTextField
              sx={{ pointerEvents: getValues('is_follow_stock_with_ean') ? 'auto' : 'none' }}
              name="ean_to_follow_stock"
              label={t('ean_to_follow_stock')}
            />
          </Box> */}
        </Stack>
      </Card>
    </Grid>
    </>
  );

  const renderMetrics = (
    <Grid xs={12} id="sec-afmetingen" sx={SECTION_SX}>
      <Card>
        <CardHeader title={t('size_volume')} />
        <Stack spacing={2} sx={{ p: 3 }}>
          {['pallet_full', 'pallet_layer'].includes(currentProduct?.unit) ? (
            <>
              <Box
                columnGap={2}
                rowGap={3}
                display="grid"
                gridTemplateColumns={{
                  xs: 'repeat(2, 1fr)',
                  md: 'repeat(3, 1fr)',
                  lg: 'repeat(4, 1fr)',
                }}
              >
                <RHFTextField
                  name="pallet_x_value"
                  label={t('pallet_x_value')}
                  type="number"
                  onBlur={handleEmptyNumbers}
                />
                <RHFTextField
                  name="pallet_y_value"
                  label={t('pallet_y_value')}
                  type="number"
                  onBlur={handleEmptyNumbers}
                />
                <RHFTextField
                  name="pallet_z_value"
                  label={t('pallet_z_value')}
                  type="number"
                  onBlur={handleEmptyNumbers}
                />
                <RHFTextField
                  name="pallet_max_weight_value"
                  label={t('pallet_max_weight_value')}
                  type="number"
                  onBlur={handleEmptyNumbers}
                />
                <RHFSelect name="unit_in_pallet" label={t('unit_in_pallet')}>
                  <MenuItem value="piece">{t('piece')}</MenuItem>
                  <MenuItem value="package">{t('package')}</MenuItem>
                  <MenuItem value="rol">{t('rol')}</MenuItem>
                  <MenuItem value="box">{t('box')}</MenuItem>
                </RHFSelect>
              </Box>
              {['pallet_layer'].includes(currentProduct?.unit) ? (
                <div>
                  <h2>Resultaten met één laag:</h2>
                  <ul>
                    <li>
                      {results?.orientationName}: <b>{results?.totalItemNumber}</b> producten,{' '}
                      {results?.totalWeight.toFixed(2)} kg, {results?.totalVolume.toFixed(3)} m³
                    </li>
                  </ul>
                </div>
              ) : null}
              {['pallet_full'].includes(currentProduct?.unit) ? (
                <div>
                  <h2>Resultaten voor volle pallets:</h2>
                  <ul>
                    <li>
                      {results?.orientationName}: <b>{results?.totalItemNumber}</b> producten,{' '}
                      {results?.totalWeight.toFixed(2)} kg, {results?.totalVolume.toFixed(3)} m³
                    </li>
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
          <Box
            columnGap={2}
            rowGap={3}
            display="grid"
            gridTemplateColumns={{
              xs: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
              lg: 'repeat(4, 1fr)',
            }}
          >
            <RHFSelect name="size_unit" label={t('size_unit')} labelColor="violet">
              <MenuItem value="">--</MenuItem>
              <Divider sx={{ borderStyle: 'dashed' }} />
              <MenuItem value="mm">{t('mm')}</MenuItem>
              <MenuItem value="cm">{t('cm')}</MenuItem>
              <MenuItem value="m">{t('m')}</MenuItem>
            </RHFSelect>
            <RHFTextField
              labelColor="violet"
              name="size_x_value"
              label={t('size_x_value')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              labelColor="violet"
              name="size_y_value"
              label={t('size_y_value')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              labelColor="violet"
              name="size_z_value"
              label={t('size_z_value')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
            <RHFTextField
              // sx={{ pointerEvents: 'none', backgroundColor: '#f5f3f3' }}
              name="volume"
              label={t('volume')}
            />
            <RHFTextField
              // sx={{ pointerEvents: 'none', backgroundColor: '#f5f3f3' }}
              name="volume_unit"
              label={t('volume_unit')}
            />

            <RHFTextField name="weight" label={t('weight')} labelColor="violet" />
            <RHFSelect name="weight_unit" label={t('weight_unit')} labelColor="violet">
              <MenuItem value="">--</MenuItem>
              <Divider sx={{ borderStyle: 'dashed' }} />
              <MenuItem value="gr">{t('gr')}</MenuItem>
              <MenuItem value="kg">{t('kg')}</MenuItem>
            </RHFSelect>
            {!['pallet_full', 'pallet_layer'].includes(currentProduct?.unit) && (
              <>
                <RHFTextField
                  labelColor="violet"
                  name="liter"
                  label={t('liter')}
                  type="number"
                  onBlur={handleEmptyNumbers}
                />
                <RHFSelect name="liter_unit" label={t('liter_unit')} labelColor="violet">
                  <MenuItem value="">--</MenuItem>
                  <Divider sx={{ borderStyle: 'dashed' }} />
                  <MenuItem value="l">{t('l')}</MenuItem>
                  <MenuItem value="ml">{t('ml')}</MenuItem>
                </RHFSelect>
                <RHFSwitch
                  name="is_brief_box"
                  labelPlacement="start"
                  label={
                    <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                      {t('is_brief_box')}
                    </Typography>
                  }
                  sx={{ mx: 0, width: 1, justifyContent: 'space-between' }}
                />
              </>
            )}

            {['pallet_layer'].includes(currentProduct?.unit) ? (
              <RHFTextField
                labelColor="violet"
                name="pallet_layer_total_number"
                label={t('pallet_layer_total_number')}
                type="number"
                onBlur={handleEmptyNumbers}
              />
            ) : ['pallet_full'].includes(currentProduct?.unit) ? (
              <RHFTextField
                labelColor="violet"
                name="pallet_full_total_number"
                label={t('pallet_full_total_number')}
                type="number"
                onBlur={handleEmptyNumbers}
              />
            ) : null}
          </Box>
        </Stack>
      </Card>
    </Grid>
  );

  const renderExtra = (
    <Grid xs={12} id="sec-anders" sx={SECTION_SX}>
      <Card>
        <CardHeader title={t('other')} />
        <Stack spacing={2} sx={{ p: 3 }}>
          <Typography variant="subtitle2">{t('important_information')}:</Typography>
          <RHFTextField
            name="important_information"
            // label={t('important_information')}
            type="textarea"
          />
        </Stack>
      </Card>
    </Grid>
  );

  const handleActionClick = (action) => {
    activeAction = action;
    handleFormSubmit();
  };
  const renderSaveButtons = (size: 'medium' | 'large') =>
    !currentProduct ? (
      <LoadingButton
        type="button"
        variant="contained"
        size={size}
        loading={isSubmitting}
        onClick={() => handleActionClick('save_back')}
      >
        {t('create_product')}
      </LoadingButton>
    ) : (
      <>
        <LoadingButton
          type="button"
          variant="outlined"
          color="primary"
          size={size}
          loading={isSubmitting}
          onClick={() => handleActionClick('save_stay')}
        >
          {t('save_stay')}
        </LoadingButton>
        <LoadingButton
          type="button"
          variant="contained"
          size={size}
          loading={isSubmitting}
          onClick={() => handleActionClick('save_back')}
        >
          {t('save_back')}
        </LoadingButton>
      </>
    );

  const renderActions = (
    <Grid xs={12}>
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        justifyContent="space-between"
        spacing={1.5}
      >
        {currentProduct ? (
          <Button
            variant="outlined"
            color="error"
            size="large"
            disabled={isSubmitting}
            onClick={() => setDeleteConfirmDialogOpen(true)}
          >
            {t('delete')}
          </Button>
        ) : (
          <span />
        )}
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5}>
          {renderSaveButtons('large')}
        </Stack>
      </Stack>
    </Grid>
  );

  const showTabs = !(
    currentProduct?.is_variant ||
    ['package', 'box', 'pallet_layer', 'pallet_full'].includes(currentProduct?.unit)
  );

  const renderHeader = (
    <Card sx={{ position: { md: 'sticky' }, top: STICKY_TOP, zIndex: 10, mb: 2 }}>
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        spacing={1.5}
        sx={{ px: 2, py: 1.5 }}
      >
        <IconButton
          onClick={() => router.back()}
          aria-label="Terug"
          sx={{ border: (th) => `solid 1px ${th.palette.divider}`, borderRadius: 1 }}
        >
          <Iconify icon="eva:arrow-ios-back-fill" />
        </IconButton>

        <Box sx={{ minWidth: 0, flex: '1 1 260px' }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
            <Typography variant="h6" noWrap title={values.title}>
              {values.title || t('create_product')}
            </Typography>
            {currentProduct ? (
              <Label
                color={currentProduct.is_product_active ? 'success' : 'default'}
                sx={{ flexShrink: 0 }}
              >
                {currentProduct.is_product_active ? 'Actief' : t('hidden')}
              </Label>
            ) : null}
          </Stack>
          <Typography variant="body2" noWrap sx={{ color: 'text.secondary' }}>
            {t('ean')} {values.ean || '—'} · {t('article_code')} {values.article_code || '—'}
          </Typography>
        </Box>

        <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" spacing={1}>
          {headerActions}
          {activeTab === 0 ? renderSaveButtons('medium') : null}
        </Stack>
      </Stack>

      {showTabs ? renderTabs : null}
    </Card>
  );

  const errorFields = Object.keys(errors);

  const sections = [
    {
      id: 'sec-basis',
      label: t('basic_information'),
      fields: ['article_code', 'ean', 'sku', 'hs_code', 'unit', 'color', 'size'],
    },
    { id: 'sec-titels', label: 'Titels & afbeeldingen', fields: ['title', 'title_long', 'images'] },
    {
      id: 'sec-merk',
      label: 'Merk & leverancier',
      fields: ['brand', 'supplier', 'supplier_article_code'],
    },
    { id: 'sec-leveranciers', label: 'Leveranciers', fields: [] },
    {
      id: 'sec-prijs',
      label: t('pricing'),
      fields: [
        'variant_discount',
        'quantity_per_unit',
        'price_cost',
        'price_per_piece',
        'price_per_unit',
        'price_consumers',
        'vat',
        'inhoud_number',
        'inhoud_unit',
        'inhoud_price',
      ],
    },
    {
      id: 'sec-locatie',
      label: 'Locatie & bestelregels',
      fields: [
        'location',
        'location_stock',
        'extra_location',
        'extra_location_stock',
        'delivery_time',
        'chip',
        'comm_channel_after_out_of_stock',
        'max_order_allowed_per_unit',
        'order_unit_amount',
        'min_order_amount',
        'min_stock_value',
        'max_stock_at_rack',
        'alternative_eans',
      ],
    },
    {
      id: 'sec-eigenschappen',
      label: 'Eigenschappen',
      fields: ['expiry_date', 'is_taken_from_another_package_ean', 'languages_on_item_package'],
    },
    {
      id: 'sec-afmetingen',
      label: 'Afmetingen & gewicht',
      fields: [
        'size_unit',
        'size_x_value',
        'size_y_value',
        'size_z_value',
        'volume',
        'volume_unit',
        'weight',
        'weight_unit',
        'liter',
        'liter_unit',
        'unit_in_pallet',
        'pallet_layer_total_number',
        'pallet_full_total_number',
      ],
    },
    { id: 'sec-categorie', label: t('categories'), fields: ['categories'] },
    {
      id: 'sec-seo',
      label: 'Beschrijving & SEO',
      fields: ['description', 'description_long', 'meta_title', 'meta_description', 'meta_keywords'],
    },
    { id: 'sec-anders', label: t('other'), fields: ['important_information'] },
    ...(currentProduct?.id ? [{ id: 'sec-historie', label: 'Geschiedenis', fields: [] }] : []),
  ];

  const renderSectionNav = (
    <Box
      component="nav"
      aria-label="Secties"
      sx={{
        display: { xs: 'none', lg: 'block' },
        flex: '0 0 188px',
        position: 'sticky',
        top: SIDE_STICKY_TOP,
      }}
    >
      <Stack spacing={0.25}>
        {sections.map((section) => {
          const count = section.fields.filter((field) => errorFields.includes(field)).length;
          return (
            <Button
              key={section.id}
              color="inherit"
              onClick={() =>
                document
                  .getElementById(section.id)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              sx={{
                justifyContent: 'space-between',
                textAlign: 'left',
                fontWeight: 400,
                color: 'text.secondary',
                px: 1.25,
              }}
            >
              {section.label}
              {count > 0 ? <Label color="error">{count}</Label> : null}
            </Button>
          );
        })}
      </Stack>
      <Typography variant="caption" sx={{ display: 'block', mt: 2, px: 1.25, color: 'text.secondary' }}>
        <Box component="span" sx={{ color: 'violet', fontWeight: 600 }}>
          Paarse velden
        </Box>{' '}
        zijn verplicht om het product zichtbaar te maken.
      </Typography>
    </Box>
  );

  const renderErrors =
    errorFields.length > 0 ? (
      <Grid xs={12}>
        <Alert severity="error">
          {errorFields.map((field) => (
            <div key={field}>
              {t(field)}: {(errors as any)[field]?.message}
            </div>
          ))}
        </Alert>
      </Grid>
    ) : null;

  const handleVisibilityToggle =
    (field: 'is_visible_particular' | 'is_visible_B2B') =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      try {
        if (currentProduct?.id) {
          const response = await axiosInstance.put(`/products/${currentProduct.id}/`, {
            [field]: e.target.checked,
            title: getValues('title'),
          });
          setValue(field, response?.data?.[field] ?? getValues(field));
        }
      } catch (error) {
        console.error('Missing Fields:', error);
        // {"Required:": [field, ...]} lists missing fields; the price rule comes as
        // {price_per_piece: "message"} and is shown as-is.
        const detail: any = Object.values(error || {})?.[0] || [];
        if (Array.isArray(detail)) {
          detail.forEach((element: string) => {
            enqueueSnackbar({ variant: 'error', message: `${t(element)} verplicht` });
          });
        } else {
          enqueueSnackbar({ variant: 'error', message: String(detail) });
        }
      }
    };

  const renderVisibility = (
    <Card>
      <CardHeader title="Zichtbaarheid" />
      <Stack sx={{ px: 2, pt: 1, pb: 2 }}>
        {(
          [
            { field: 'is_visible_particular', label: 'Particulier', host: 'kooptop.com' },
            { field: 'is_visible_B2B', label: 'B2B', host: 'europowerbv.com' },
          ] as const
        ).map((channel) => {
          const visible = !!getValues(channel.field);
          return (
            <Stack
              key={channel.field}
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ minHeight: 52 }}
            >
              <Switch
                disabled={!canToggle}
                checked={visible}
                onChange={handleVisibilityToggle(channel.field)}
                inputProps={{ 'aria-label': `Zichtbaar op ${channel.host}` }}
              />
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="subtitle2">{channel.label}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {channel.host}
                </Typography>
              </Box>
              {visible && currentProduct?.id ? (
                <Link
                  target="_blank"
                  rel="noreferrer"
                  href={`https://${channel.host}/product/${currentProduct.id}/${currentProduct.slug}`}
                  variant="body2"
                  sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}
                >
                  Bekijk ↗
                </Link>
              ) : null}
            </Stack>
          );
        })}

        {currentProduct?.parent_product ? (
          <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
            <Link
              href={paths.dashboard.product.edit(currentProduct?.parent_product)}
              variant="body2"
              sx={{ fontWeight: 600 }}
            >
              {t('main_product')}
            </Link>
            <Link
              href={`${paths.dashboard.product.edit(currentProduct?.parent_product)}?tab=1`}
              variant="body2"
              sx={{ fontWeight: 600 }}
            >
              {t('bundles')}
            </Link>
          </Stack>
        ) : null}
      </Stack>
    </Card>
  );

  const renderPreview = mdUp ? (
    <Card>
      <CardHeader title={t('preview')} />
      <Box sx={{ p: 2 }}>
        <Box
          sx={{
            p: 1.5,
            borderRadius: 1.5,
            border: (th) => `solid 1px ${th.palette.divider}`,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {getValues('images')?.[0] && (
            <img
              src={`${IMAGE_FOLDER_PATH}${getValues('images')?.[0]}`}
              alt=""
              style={{
                width: 'auto',
                height: 'auto',
                maxHeight: '180px',
                maxWidth: '100%',
                alignSelf: 'center',
              }}
            />
          )}
          <Typography variant="subtitle2" sx={{ mt: 1 }}>
            {getValues('title')}
          </Typography>
          <Stack direction="row" alignItems="baseline" spacing={1}>
            {getValues('price_per_piece') ? (
              <Typography variant="subtitle1" sx={{ color: '#E94560' }}>
                €
                {(
                  Number(getValues('price_per_piece') || 0) *
                  (1 + Number(getValues('vat') || 0) / 100)
                ).toFixed(2)}
              </Typography>
            ) : null}
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', textDecoration: 'line-through' }}
            >
              {Number(getValues('price_consumers') || 0).toFixed(2)}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', ml: 'auto !important' }}>
              {Number(getValues('sell_count'))} verkocht
            </Typography>
          </Stack>
          <Rating
            defaultValue={parseFloat(getValues('average_rating') || '4.55')}
            onChange={undefined}
          />
        </Box>
      </Box>
    </Card>
  ) : null;

  const freeStock = Number(values.free_stock) || 0;
  const overallStock = Number(values.overall_stock) || 0;

  const renderStock = (
    <Card
      sx={{
        pointerEvents:
          currentProduct?.is_variant ||
          !['m.sahin@europowerbv.nl', 'hatice.sahin@europowerbv.nl'].includes(user?.email)
            ? 'none'
            : 'auto',
      }}
    >
      <CardHeader
        title={t('stock')}
        subheader={
          lastPhysicalCheckDate
            ? `Geteld op ${format(new Date(lastPhysicalCheckDate), 'dd-MM-yyyy HH:mm')}`
            : undefined
        }
      />
      <Stack spacing={2} sx={{ p: 2 }}>
        <Box columnGap={1.5} rowGap={2} display="grid" gridTemplateColumns="repeat(2, 1fr)">
          <RHFTextField
            size="small"
            name="free_stock"
            label={t('free_stock')}
            type="number"
            onBlur={handleEmptyNumbers}
          />
          <RHFTextField
            size="small"
            name="overall_stock"
            label={t('overall_stock')}
            type="number"
            onBlur={handleEmptyNumbers}
          />
        </Box>
        <LinearProgress
          variant="determinate"
          color={freeStock > 0 ? 'success' : 'error'}
          value={overallStock > 0 ? Math.min(100, Math.max(0, (freeStock / overallStock) * 100)) : 0}
          sx={{ height: 6, borderRadius: 1 }}
        />

        {currentProduct?.is_variant ? null : (
          <>
            <Typography variant="overline" sx={{ color: 'text.secondary' }}>
              Gereserveerd
            </Typography>
            <Box columnGap={1.5} rowGap={2} display="grid" gridTemplateColumns="repeat(2, 1fr)">
              <RHFTextField
                size="small"
                name="number_in_order"
                label={t('number_in_order')}
                type="number"
                helperText={renderReservations('number_in_order')}
                onBlur={handleEmptyNumbers}
              />
              <RHFTextField
                size="small"
                name="number_in_offer"
                label={t('number_in_offer')}
                type="number"
                helperText={renderReservations('number_in_offer')}
                onBlur={handleEmptyNumbers}
              />
              <RHFTextField
                size="small"
                name="number_in_pakbon"
                label={t('number_in_pakbon')}
                type="number"
                helperText={renderReservations('number_in_pakbon')}
                onBlur={handleEmptyNumbers}
              />
              <RHFTextField
                size="small"
                name="number_in_confirmation"
                label={t('number_in_confirmation')}
                type="number"
                helperText={renderReservations('number_in_confirmation')}
              />
              <RHFTextField
                size="small"
                name="number_in_werkbon"
                label={t('number_in_werkbon')}
                type="number"
                helperText={renderReservations('number_in_werkbon')}
                onBlur={handleEmptyNumbers}
              />
              <RHFTextField
                size="small"
                name="number_in_other"
                label={t('number_in_other')}
                type="number"
                helperText={renderReservations('number_in_other')}
                onBlur={handleEmptyNumbers}
              />
            </Box>
            <Divider sx={{ borderStyle: 'dashed' }} />
            <RHFTextField
              size="small"
              disabled={currentProduct?.is_variant}
              name="sell_count"
              label={t('sell_count')}
              type="number"
              onBlur={handleEmptyNumbers}
            />
          </>
        )}
      </Stack>
    </Card>
  );

  const renderPendingChanges =
    pendingChanges && pendingChanges.length > 0 ? (
      <Card>
        <CardHeader title={t('Wijzigingen')} />
        <Box component="ul" sx={{ m: 0, p: 2, pl: 4, typography: 'body2' }}>
          {pendingChanges.map((change, idx) => (
            <li key={idx}>{change.message}</li>
          ))}
        </Box>
      </Card>
    ) : null;

  if (!isNewProduct && !currentProduct)
    return (
      <div style={{ textAlign: 'center' }}>
        <Iconify icon="svg-spinners:8-dots-rotate" />
      </div>
    );
  return (
    <FormProvider methods={methods} onSubmit={handleFormSubmit}>
      {renderHeader}

      {activeTab === 0 ? (
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'stretch', md: 'flex-start' },
            gap: 2,
          }}
        >
          {renderSectionNav}

          <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
            <Grid container spacing={2}>
              {renderErrors}
              {renderDetails}
              {renderTitles}
              {renderDetails2}
              <Grid xs={12} id="sec-leveranciers" sx={SECTION_SX}>
                <ProductSuppliersCard
                  productId={currentProduct?.id ? Number(currentProduct.id) : undefined}
                  sellPrice={currentProduct?.price_per_piece}
                  costPrice={values.price_cost as number | string}
                  ownFree={currentProduct?.free_stock}
                  ownTotal={currentProduct?.overall_stock}
                  onOffersChange={setSupplierOffers}
                  originSupplierName={(currentProduct as any)?.origin_supplier_name}
                />
              </Grid>
              {renderPricing}
              {renderProperties}
              {renderMetrics}
              {renderCategories}
              {renderDescription}
              {renderExtra}

              {currentProduct?.id && (
                <Grid xs={12} id="sec-historie" sx={SECTION_SX}>
                  <ProductDetailsHistory currentProduct={currentProduct} />
                </Grid>
              )}
              {renderActions}
            </Grid>
          </Box>

          <Stack
            spacing={2}
            sx={{
              flexShrink: 0,
              width: { xs: 1, md: 320 },
              position: { md: 'sticky' },
              top: SIDE_STICKY_TOP,
              maxHeight: { md: 'calc(100vh - 220px)', lg: 'calc(100vh - 284px)' },
              overflowY: { md: 'auto' },
              // Cards keep their height; the column scrolls instead.
              '& > *': { flexShrink: 0 },
            }}
          >
            {renderVisibility}
            {renderStock}
            {renderPreview}
            {renderPendingChanges}
          </Stack>
        </Box>
      ) : activeTab === 1 ? (
        <ProductVariantForm currentProduct={currentProduct} activeTab={activeTab} />
      ) : (
        <ProductSiblingForm currentProduct={currentProduct} activeTab={activeTab} />
      )}

      {isImageGalleryOpen ? (
        <ImageGallery
          maxNumberOfSelectedImages={10}
          onClose={() => setImageGalleryOpen(false)}
          onSelect={handleSelectImage}
          name={getValues('ean')}
        />
      ) : null}
      {isDeleteConfirmDialogOpen ? (
        <ConfirmDialog
          open={isDeleteConfirmDialogOpen}
          onClose={() => setDeleteConfirmDialogOpen(false)}
          title={t('delete')}
          content={t('sure_delete')}
          action={
            <Button
              variant="contained"
              color="error"
              onClick={() => handleDeleteProduct(currentProduct?.id)}
            >
              {t('delete')}
            </Button>
          }
        />
      ) : null}
      <Lightbox open={openLightBox} close={() => setOpenLightBox(false)} slides={lightBoxSlides} />
    </FormProvider>
  );
}

const roundUp = (num) => parseFloat(num || 0).toFixed(2);

const getRandomMarkup = () => {
  return 1.5 + Math.random() * 0.5; // Random number between 1.5 and 2
};

function convertSizeToCm(size, unit) {
  if (unit === 'mm') return size / 10;
  if (unit === 'm') return size * 100;
  return size;
}

function convertWeightToKg(weight, unit) {
  if (unit === 'gr') return weight / 1000;
  return weight;
}
