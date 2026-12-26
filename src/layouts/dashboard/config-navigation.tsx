import { useMemo } from 'react';

import { paths } from 'src/routes/paths';

import { useTranslate } from 'src/locales';

import SvgColor from 'src/components/svg-color';

import { useKlantkaartEnabled } from 'src/sections/klantkaart/use-klantkaart-enabled';

// ----------------------------------------------------------------------

const icon = (name: string) => (
  <SvgColor src={`/assets/icons/navbar/${name}.svg`} sx={{ width: 1, height: 1 }} />
  // OR
  // <Iconify icon="fluent:mail-24-filled" />
  // https://icon-sets.iconify.design/solar/
  // https://www.streamlinehq.com/icons
);

const ICONS = {
  job: icon('ic_job'),
  blog: icon('ic_blog'),
  chat: icon('ic_chat'),
  mail: icon('ic_mail'),
  user: icon('ic_user'),
  file: icon('ic_file'),
  lock: icon('ic_lock'),
  tour: icon('ic_tour'),
  order: icon('ic_order'),
  label: icon('ic_label'),
  blank: icon('ic_blank'),
  kanban: icon('ic_kanban'),
  folder: icon('ic_folder'),
  banking: icon('ic_banking'),
  booking: icon('ic_booking'),
  invoice: icon('ic_invoice'),
  product: icon('ic_product'),
  calendar: icon('ic_calendar'),
  disabled: icon('ic_disabled'),
  external: icon('ic_external'),
  menuItem: icon('ic_menu_item'),
  ecommerce: icon('ic_ecommerce'),
  analytics: icon('ic_analytics'),
  dashboard: icon('ic_dashboard'),
};

// ----------------------------------------------------------------------

export function useNavData() {
  const { t } = useTranslate();
  const klantkaartEnabled = useKlantkaartEnabled();

  const data = useMemo(
    () => [
      // MANAGEMENT
      // ----------------------------------------------------------------------
      {
        subheader: t('overview'),
        items: [
          // ORDER
          {
            title: t('order'),
            path: paths.dashboard.order.root,
            icon: ICONS.order,
            children: [
              { title: t('list'), path: paths.dashboard.order.root },
              { title: t('new_order'), path: paths.dashboard.order.new },
              { title: t('carts'), path: paths.dashboard.order.carts },
              { title: t('payments'), path: paths.dashboard.order.payments },
              // { title: t('details'), path: paths.dashboard.order.demo.details },
            ],
          },
          // PRODUCT
          {
            title: t('product'),
            path: paths.dashboard.product.root,
            icon: ICONS.product,
            children: [
              { title: t('list'), path: paths.dashboard.product.root },
              { title: t('create'), path: paths.dashboard.product.new },
            ],
          },
          // METRICS
          {
            title: 'Metrics',
            path: paths.dashboard.metrics,
            icon: ICONS.dashboard,
          },
          // Campaign
          {
            title: t('acties'),
            path: paths.dashboard.campaign.root,
            icon: ICONS.order,
            children: [
              { title: t('list'), path: paths.dashboard.campaign.root },
              { title: t('create'), path: paths.dashboard.campaign.new },
            ],
          },
          // Pop-ups on the storefront's home page
          {
            title: 'Pop-ups',
            path: paths.dashboard.homeMessage.root,
            icon: ICONS.label,
            children: [
              { title: t('list'), path: paths.dashboard.homeMessage.root },
              { title: t('create'), path: paths.dashboard.homeMessage.new },
            ],
          },
          // Brand
          {
            title: t('brand'),
            path: paths.dashboard.brand.root,
            icon: ICONS.order,
            children: [
              { title: t('list'), path: paths.dashboard.brand.root },
              { title: t('create'), path: paths.dashboard.brand.new },
            ],
          },
          // Category
          {
            title: t('category'),
            path: paths.dashboard.category.root,
            icon: ICONS.order,
            children: [
              { title: t('list'), path: paths.dashboard.category.root },
              { title: t('create'), path: paths.dashboard.category.new },
            ],
          },
          // Supplier
          {
            title: t('supplier'),
            path: paths.dashboard.supplier.list,
            icon: ICONS.order,
            children: [
              { title: t('list'), path: paths.dashboard.supplier.list },
              { title: t('create'), path: paths.dashboard.supplier.new },
            ],
          },
          // PURCHASE
          {
            title: t('purchase'),
            path: paths.dashboard.purchase.list,
            icon: ICONS.order,
            children: [
              // { title: t('profile'), path: paths.dashboard.statics.root },
              // { title: t('cards'), path: paths.dashboard.statics.cards },
              { title: t('list'), path: paths.dashboard.purchase.list },
              { title: t('create'), path: paths.dashboard.purchase.new },
              { title: t('bestel_advies'), path: paths.dashboard.purchase.offers },
              { title: t('offers_sent_to_supplier'), path: paths.dashboard.purchase.offersSent },
              // { title: t('edit'), path: paths.dashboard.statics.demo.edit },
              // { title: t('account'), path: paths.dashboard.statics.account },
            ],
          },
          // USER
          {
            title: t('user'),
            path: paths.dashboard.user.list,
            icon: ICONS.user,
            // Klantkaart lives under this item but outside the user paths.
            activePaths: [paths.dashboard.klantkaart.root],
            children: [
              // { title: t('profile'), path: paths.dashboard.user.root },
              // { title: t('cards'), path: paths.dashboard.user.cards },
              { title: t('list'), path: paths.dashboard.user.list },
              { title: t('create'), path: paths.dashboard.user.new },
              // Only while the backend feature is switched on
              ...(klantkaartEnabled
                ? [
                    {
                      title: 'Klantkaart',
                      path: paths.dashboard.klantkaart.root,
                      children: [
                        {
                          title: 'Klanten',
                          path: paths.dashboard.klantkaart.root,
                          // A customer's own pages belong to this entry.
                          activePaths: [`${paths.dashboard.klantkaart.root}/klant`],
                        },
                        { title: 'Partnerprogramma', path: paths.dashboard.klantkaart.program },
                        {
                          title: 'Klantkaarten',
                          path: paths.dashboard.klantkaart.cards,
                        },
                        { title: 'Omzet en korting', path: paths.dashboard.klantkaart.turnover },
                        {
                          title: 'Verzendabonnementen',
                          path: paths.dashboard.klantkaart.subscriptions,
                        },
                        { title: 'Overeenkomsten', path: paths.dashboard.klantkaart.contracts },
                        { title: 'Historie', path: paths.dashboard.klantkaart.audit },
                      ],
                    },
                  ]
                : []),
              // { title: t('edit'), path: paths.dashboard.user.demo.edit },
              // { title: t('account'), path: paths.dashboard.user.account },
            ],
          },
          // EMPLOYEE
          {
            title: t('employee'),
            path: paths.dashboard.employee.list,
            icon: ICONS.user,
            children: [
              // { title: t('profile'), path: paths.dashboard.employee.root },
              // { title: t('cards'), path: paths.dashboard.employee.cards },
              { title: t('list'), path: paths.dashboard.employee.list },
              { title: t('create'), path: paths.dashboard.employee.new },
              // { title: t('edit'), path: paths.dashboard.employee.demo.edit },
              // { title: t('account'), path: paths.dashboard.employee.account },
            ],
          },
          // STATICS
          {
            title: t('statics'),
            path: paths.dashboard.statics.list,
            icon: ICONS.user,
            children: [
              // { title: t('profile'), path: paths.dashboard.statics.root },
              // { title: t('cards'), path: paths.dashboard.statics.cards },
              { title: t('list'), path: paths.dashboard.statics.list },
              // { title: t('create'), path: paths.dashboard.statics.new },
              // { title: t('edit'), path: paths.dashboard.statics.demo.edit },
              // { title: t('account'), path: paths.dashboard.statics.account },
            ],
          },

          // LOGS
          // {
          //   title: t('logs'),
          //   path: paths.dashboard.logs.list,
          //   icon: ICONS.user,
          //   children: [
          //     // { title: t('profile'), path: paths.dashboard.logs.root },
          //     // { title: t('cards'), path: paths.dashboard.logs.cards },
          //     { title: t('list'), path: paths.dashboard.logs.list },
          //     // { title: t('create'), path: paths.dashboard.logs.new },
          //     // { title: t('edit'), path: paths.dashboard.logs.demo.edit },
          //     // { title: t('account'), path: paths.dashboard.logs.account },
          //   ],
          // },
          // MAP
          {
            title: t('map'),
            path: paths.dashboard.map.list,
            icon: ICONS.user,
            children: [
              // { title: t('profile'), path: paths.dashboard.map.root },
              // { title: t('cards'), path: paths.dashboard.map.cards },
              { title: t('list'), path: paths.dashboard.map.list },
              // { title: t('create'), path: paths.dashboard.map.new },
              // { title: t('edit'), path: paths.dashboard.map.demo.edit },
              // { title: t('account'), path: paths.dashboard.map.account },
            ],
          },


          // INVOICE
          {
            title: t('invoice'),
            path: paths.dashboard.invoice.root,
            icon: ICONS.invoice,
            children: [
              { title: t('list'), path: paths.dashboard.invoice.root },
            ],
          },

          // // LANGUAGE
          // {
          //   title: t('language'),
          //   path: paths.dashboard.language.root,
          //   icon: ICONS.order,
          //   children: [
          //     { title: t('list'), path: paths.dashboard.language.root },
          //     { title: t('create'), path: paths.dashboard.language.new },
          //   ],
          // },

          // CALENDAR
          {
            title: t('calendar'),
            path: paths.dashboard.calendar,
            icon: ICONS.calendar,
          },

          // KANBAN
          {
            title: t('kanban'),
            path: paths.dashboard.kanban,
            icon: ICONS.kanban,
          },
        ],
      },
    ],
    [t, klantkaartEnabled]
  );

  return data;
}
