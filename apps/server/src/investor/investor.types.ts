// One line of a 13F report: a US-listed security held at the quarter's end
export type Position = {
  cusip: string;
  name: string;
  shares: number;
  // Dollars
  value: number;
};

export type Filing = { id: string; filedOn: string; quarterEnd: string };

export type Trade = {
  name: string;
  // Bought for the first time, or sold out
  isWhole: boolean;
};

export type InvestorId =
  | 'berkshire'
  | 'duquesne'
  | 'bridgewater'
  | 'appaloosa'
  | 'baupost'
  | 'himalaya';

export type Investor = {
  id: InvestorId;
  quarterEnd: string;
  filedOn: string;
  // Percent of the quarter before that was put in, or taken out when negative
  net: number;
  // The largest of each by money
  bought: Trade | null;
  sold: Trade | null;
};
