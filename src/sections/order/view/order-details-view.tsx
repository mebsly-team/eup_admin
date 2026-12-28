'use client';

import { useState, useEffect, useCallback } from 'react';

import Stack from '@mui/material/Stack';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Unstable_Grid2';

import { useRouter } from 'src/routes/hooks';

import axiosInstance from 'src/utils/axios';

import { useTranslate } from 'src/locales';
import { useAuthContext } from 'src/auth/hooks';

import { useSnackbar } from 'src/components/snackbar';
import { useSettingsContext } from 'src/components/settings';

import OrderBonusCard from 'src/sections/klantkaart/components/order-bonus-card';

import OrderDetailsInfo from '../order-details-info';
import OrderDetailsItems from '../order-details-item';
import OrderDetailsToolbar from '../order-details-toolbar';
import OrderDetailsFinance from '../order-details-finance';
import OrderDetailsHistory from '../order-details-history';
import OrderDetailsDurations from '../order-details-durations';

// ----------------------------------------------------------------------

type Props = {
  id: string;
};

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending_order', label: 'Order' },
  { value: 'user_pending', label: 'Op klant' },
  { value: 'werkbon', label: 'Orderpicker' },
  { value: 'packing', label: 'Pakbon' }, // Verpakking
  { value: 'shipped', label: 'Verzonden' },
  { value: 'delivered', label: 'Geleverd' },
  { value: 'cancelled', label: 'Geannuleerd' },
  { value: 'refunded', label: 'Terugbetaald' },
  { value: 'pending_offer', label: 'Offer' },
  { value: 'confirmed', label: 'Bevestigd' },
  { value: 'other', label: 'Anders' },
];
export const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Betaald' },
  { value: 'unpaid', label: 'Onbetaald' }
];

export default function OrderDetailsView({ id }: Props) {
  const [currentOrder, setCurrentOrder] = useState({});
  const settings = useSettingsContext();
  const { t } = useTranslate();
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (id) {
      getOrder(id);
    }
  }, [id]);

  // Function to handle invoice download
  const handleDownloadDocument = async ({ doc = 'invoice', customUrl }: { doc?: string; customUrl?: string } = {}) => {
    try {
      const targetUrl = customUrl || `/${doc}/${id}/?all=true`;
      const initialResponse = await axiosInstance.get(targetUrl, {
        responseType: 'blob',
        validateStatus: (status) => status < 400 || status === 301,
      });

      let response = initialResponse;

      // Handle 301 redirection
      if (initialResponse.status === 301) {
        const redirectedUrl = initialResponse.headers.location;
        response = await axiosInstance.get(redirectedUrl, {
          responseType: 'blob',
        });
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${doc}_${id}.pdf`); // Set the file name
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);

      if (doc === 'invoice') {
        updateOrder(id, {
          history: [...currentOrder.history, {
            date: new Date(),
            event: `Invoice gedownload door ${user?.email}`,
          }],
          status: 'confirmed',
        });
      }
    } catch (error) {
      console.error('Failed to download:', error);
    }
  };

  const getOrder = async (orderId: string) => {
    try {
      const response = await axiosInstance.get(`/orders/${orderId}/?all=true`);
      if (response.status === 200) {
        const { data } = response;
        
        if (!data.is_paid) {
          try {
            const checkResp = await axiosInstance.get(`/orders/${orderId}/check-snelstart-payment/`);
            if (checkResp.data && checkResp.data.is_paid) {
              data.is_paid = true;
              enqueueSnackbar(t('Order payment status updated from Snelstart'), { variant: 'success' });
            }
          } catch (checkError) {
            console.error('Error checking Snelstart payment:', checkError);
          }
        }
        
        setCurrentOrder(data || {});
      } else {
        console.error('Failed to fetch order, status code:', response.status);
      }
    } catch (error) {
      console.error('Error fetching order:', error);
    }
  };

  const updateOrder = async (orderId: string, data: any) => {
    try {
      const response = await axiosInstance.patch(`/orders/${orderId}/`, data);
      if (response.status === 200) {
        const { data } = response;
        setCurrentOrder(data || {});
        return data;
      } 
        // Throw an error with the response for catch block
        const error = new Error('Failed to update order');
        // @ts-ignore
        error.response = response;
        throw error;
      
    } catch (error) {
      // Rethrow error so caller can handle it
      throw error;
    }
  };
  const sendToSnelstart = async ({ id }) => {
    try {
      const response = await axiosInstance.post(`/snelstart/`, { order_id: id });
      const data = response?.data;
      if (data?.status === 'error' && data?.message) {
        let msg = data.message;
        try {
          const parsed = typeof msg === 'string' && (msg.startsWith('{') || msg.startsWith('[')) ? JSON.parse(msg) : null;
          if (Array.isArray(parsed)) msg = parsed.map((e) => e?.message || JSON.stringify(e)).join(' | ');
        } catch { }
        enqueueSnackbar(String(msg), { variant: 'error' });
        return;
      }
      if (response.status === 201) {
        console.log("🚀 ~ sendToSnelstart ~ response:", response)
        enqueueSnackbar(t('Order is succesvol verzonden naar Snelstart'), { variant: 'success' });

        // Update local state to reflect changes immediately
        getOrder(id);

        // Set invoice_date to current date when Snelstart order is created
        // const newHistory = currentOrder.history;
        // newHistory.push({
        //   date: new Date(),
        //   event: `Order verzonden naar Snelstart door ${user?.email}`,
        // });

        // updateOrder(id, {
        //   is_sent_to_snelstart: true,
        //   invoice_date: new Date().toISOString().split('T')[0],
        //   history: newHistory,
        // });
      } else {
        const msg = data?.message || t('Niet gelukt om deze bestelling naar Snelstart te verzenden');
        let finalMsg = msg as any;
        try {
          const parsed = typeof msg === 'string' && (msg.startsWith('{') || msg.startsWith('[')) ? JSON.parse(msg) : null;
          if (Array.isArray(parsed)) finalMsg = parsed.map((e) => e?.message || JSON.stringify(e)).join(' | ');
        } catch { }
        enqueueSnackbar(String(finalMsg), { variant: 'error' });
      }
    } catch (error) {
      const err = error as any;
      let msg = err?.message || err?.detail || err?.error || err?.data?.message || err;
      try {
        const parsed = typeof msg === 'string' && (msg.startsWith('{') || msg.startsWith('[')) ? JSON.parse(msg) : null;
        if (Array.isArray(parsed)) msg = parsed.map((e) => e?.message || JSON.stringify(e)).join(' | ');
      } catch { }
      enqueueSnackbar(String(msg || t('Niet gelukt om deze bestelling naar Snelstart te verzenden.')), { variant: 'error' });
    }
  };

  const handleSendOffer = async ({ id }: { id: string }) => {
    try {
      const response = await axiosInstance.post(`/send_offer_to_customer/${id}/`);
      if (response.status === 200 || response.status === 201) {
        enqueueSnackbar(t('Offer is succesvol verzonden naar klant'), { variant: 'success' });
        const newHistory = (currentOrder as any).history || [];
        newHistory.push({
          date: new Date(),
          event: `Offer verzonden naar klant door ${user?.email}`,
        });
        updateOrder(id, {
          history: newHistory,
        });
      } else {
        console.error('Failed to send offer to customer, status code:', response.status);
        enqueueSnackbar(t('Niet gelukt om offer naar klant te verzenden'), { variant: 'error' });
      }
    } catch (error) {
      console.error('Error sending offer to customer:', error);
      enqueueSnackbar(t('Niet gelukt om offer naar klant te verzenden.'), { variant: 'error' });
    }
  };
  const handleSendInvoice = async ({ id, email }: { id: string, email?: string }) => {
    try {
      const response = await axiosInstance.post(`/send_invoice_to_customer/${id}/`, email ? { email } : {});
      if (response.status === 200 || response.status === 201) {
        console.log("🚀 ~ handleSendInvoice ~ response:", response)
        enqueueSnackbar(t('Invoice is succesvol verzonden naar klant'), { variant: 'success' });
        const newHistory = (currentOrder as any).history || [];
        newHistory.push({
          date: new Date(),
          event: `Invoice verzonden naar klant door ${user?.email}`,
        });
        updateOrder(id, {
          history: newHistory,
        });
      } else {
        console.error('Failed to send invoice to customer, status code:', response.status);
        enqueueSnackbar(t('Niet gelukt om invoice naar klant te verzenden'), { variant: 'error' });
      }
    } catch (error) {
      console.error('Error sending invoice to customer:', error);
      enqueueSnackbar(t('Niet gelukt om invoice naar klant te verzenden.'), { variant: 'error' });
    }
  };

  const handleAddToLatestInvoice = async ({ id }: { id: string }) => {
    try {
      const response = await axiosInstance.post(`/orders/${id}/add_to_latest_invoice/`);
      if (response.status === 200) {
        enqueueSnackbar(t('Toegevoegd aan de nieuwste factuur'), { variant: 'success' });
        
        const newHistory = (currentOrder as any).history || [];
        newHistory.push({
          date: new Date(),
          event: `Toegevoegd aan de nieuwste factuur door ${user?.email}`,
        });
        
        await updateOrder(id, {
          status: 'confirmed',
          history: newHistory,
        });
        
        getOrder(id);
      } else {
        enqueueSnackbar(t('Niet gelukt om aan de factuur toe te voegen'), { variant: 'error' });
      }
    } catch (error: any) {
      console.error('Error adding to latest invoice:', error);
      enqueueSnackbar(error?.response?.data?.error || t('Niet gelukt om aan de factuur toe te voegen'), { variant: 'error' });
    }
  };

  const handleChangeStatus = useCallback(
    (newValue: string) => {
      const newHistory = currentOrder.history;
      newHistory.push({
        date: new Date(),
        event: `Status gewijzigd in ${t(newValue)} door ${user?.email}`,
      });
      updateOrder(id, {
        status: newValue,
        history: newHistory,
        // extra_note: "", // Removed to preserve extra_note on status change
      });
    },
    [currentOrder.history, id, t]
  );
  const onPaymentChangeStatus = useCallback(
    (newValue: string) => {
      const newHistory = currentOrder.history;
      newHistory.push({
        date: new Date(),
        event: `Betaling status gewijzigd in ${t(newValue)} door ${user?.email}`,
      });
      updateOrder(id, {
        is_paid: newValue === 'paid',
        history: newHistory,
      });
    },
    [currentOrder.history, user?.email, id, t]
  );

  if (!currentOrder) return <></>;

  return (
    <Container maxWidth={settings.themeStretch ? false : 'lg'}>
      <OrderDetailsToolbar
        onBack={router.back}
        currentOrder={currentOrder}
        onChangeStatus={handleChangeStatus}
        onPaymentChangeStatus={onPaymentChangeStatus}
        statusOptions={ORDER_STATUS_OPTIONS}
        paymentStatusOptions={PAYMENT_STATUS_OPTIONS}
        handleDownloadDocument={handleDownloadDocument}
        sendToSnelstart={sendToSnelstart}
        handleSendInvoice={handleSendInvoice}
        handleSendOffer={handleSendOffer}
        handleAddToLatestInvoice={handleAddToLatestInvoice}
        updateOrder={updateOrder}
      />

      <Grid container spacing={3}>
        <Grid xs={12} md={8}>
          <Stack spacing={3} direction={{ xs: 'column', md: 'column' }}>
            <OrderDetailsItems currentOrder={currentOrder} updateOrder={updateOrder} />

            <OrderDetailsHistory currentOrder={currentOrder} />
          </Stack>
        </Grid>

        <Grid xs={12} md={4}>
          <Stack spacing={3}>
            <OrderDetailsInfo
              currentOrder={currentOrder}
              customer={currentOrder.user || {}}
              delivery={currentOrder.delivered_date || {}}
              payment={currentOrder.payment_reference}
              shippingAddress={currentOrder.shipping_address || {}}
              invoiceAddress={currentOrder.invoice_address || {}}
              updateOrder={updateOrder}
              orderId={id}
            />

            <OrderBonusCard
              orderId={id}
              watch={['total', 'status', 'is_paid'].map((key) => (currentOrder as any)[key]).join('-')}
              onChanged={() => getOrder(id)}
            />

            <OrderDetailsDurations currentOrder={currentOrder} />

            <OrderDetailsFinance orderId={id} currentOrder={currentOrder} />
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
