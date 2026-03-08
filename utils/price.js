/**
 * Reusable price/discount helpers (pure, no DB).
 * Use in cart, order, product display, etc.
 */

export const round = (n) => Math.round(Number(n) * 100) / 100;

export function isDiscountActive(product) {
    const d = product.discount;
    if (!d?.isActive || !d.discountPercentage) return false;
    const now = new Date();
    if (d.discountStartDate && now < new Date(d.discountStartDate)) return false;
    if (d.discountEndDate && now > new Date(d.discountEndDate)) return false;
    return true;
}

/** Returns { unitPrice, discountPerUnit } for one product. */
export function getEffectivePrice(product) {
    const base = product.price ?? 0;
    if (!isDiscountActive(product)) {
        return { unitPrice: round(base), discountPerUnit: 0 };
    }
    const discountPerUnit = (base * product.discount.discountPercentage) / 100;
    const unitPrice = round(Math.max(0, base - discountPerUnit));
    return { unitPrice, discountPerUnit: round(discountPerUnit) };
}
