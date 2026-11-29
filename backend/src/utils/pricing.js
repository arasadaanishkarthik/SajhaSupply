export function computeUnitPriceForQty(product, quantity, { collectiveMode = false } = {}) {
  const retailPrice = Number(product.price ?? product.unitPrice ?? 0);
  const wholesalePrice = Number(product.wholesalePrice ?? product.bulkPrice ?? retailPrice);
  const moq = Number(product.minimumOrderQuantity ?? product.minBulkQty ?? 1);
  const meetsMoq = quantity >= moq;
  const tiers = Array.isArray(product.bulkTiers) ? [...product.bulkTiers] : [];
  tiers.sort((a, b) => Number(b.minQty) - Number(a.minQty));

  if (collectiveMode || meetsMoq) {
    const matchedTier = tiers.find((t) => quantity >= Number(t.minQty));
    if (matchedTier) {
      const appliedUnitPrice = Number(matchedTier.price);
      return {
        retailUnitPrice: retailPrice,
        appliedUnitPrice,
        tierLabel: matchedTier.label || `${matchedTier.minQty}+ units`,
        savingsPerUnit: Math.max(0, retailPrice - appliedUnitPrice),
        meetsMoq,
      };
    }

    return {
      retailUnitPrice: retailPrice,
      appliedUnitPrice: wholesalePrice,
      tierLabel: collectiveMode ? 'Collective Bulk' : `Bulk (${moq}+ units)`,
      savingsPerUnit: Math.max(0, retailPrice - wholesalePrice),
      meetsMoq,
    };
  }

  return {
    retailUnitPrice: retailPrice,
    appliedUnitPrice: retailPrice,
    tierLabel: 'Retail',
    savingsPerUnit: 0,
    meetsMoq: false,
  };
}

export function calculateDeliveryCharge(subtotalAmount, deliveryMode = 'individual') {
  if (deliveryMode === 'collection_point') {
    return subtotalAmount >= 10000 ? 0 : 120;
  }
  if (subtotalAmount >= 5000) return 0;
  return 80;
}
