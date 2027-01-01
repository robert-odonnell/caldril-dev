import { Offers } from "Shop/offers.ts";

for (const offer of providers(Offers)) {
  const discount = offer.create();
  console.log(discount.percent() + "% off");
}
