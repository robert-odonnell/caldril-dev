/** @library shop.catalog
 * @version 1
 * @grants read */
export declare const Catalog: {
  title(sku: string): string;
};

console.log(Catalog.title("tea"));
