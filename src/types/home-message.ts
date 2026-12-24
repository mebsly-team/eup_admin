import { ICampaignStatus } from './campaign';

export type IHomeMessageKind = 'promotion' | 'announcement' | 'warning';
export type IHomeMessageShop = 'both' | 'kooptop' | 'europowerbv';
export type IHomeMessageFrequency = 'once' | 'daily' | 'session';

// A pop-up on the webshops' home page (/api/home-messages/).
export type IHomeMessage = {
  id: number;
  kind: IHomeMessageKind;
  title: string;
  highlight: string;
  message: string;
  image: string;
  image_fit: 'contain' | 'cover';
  button_text: string;
  button_link: string;
  shop: IHomeMessageShop;
  frequency: IHomeMessageFrequency;
  is_active: boolean;
  start_date: string;
  end_date: string | null;
  sort_order: number;
  status: ICampaignStatus;
};
