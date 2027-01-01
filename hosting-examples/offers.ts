export interface Discount {
  percent(): number;
}
export const Offers: Provision<Discount> = Symbol("offers");

export class SummerSale implements Discount {
  percent(): number { return 10; }
}
provide(Offers, SummerSale);
