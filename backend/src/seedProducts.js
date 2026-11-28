import 'dotenv/config';
import mongoose from 'mongoose';
import { products } from '../../src/data/products.js';
import { connectDatabase } from './config/db.js';
import Product from './models/Product.js';

await connectDatabase();
try {
  const operations = products.map((product) => ({
    updateOne: {
      filter: { legacyId: product.id },
      update: {
        $set: {
          legacyId: product.id,
          name: product.name,
          description: product.description,
          category: product.category,
          categoryId: product.categoryId,
          variant: product.variant,
          image: product.image,
          images: product.image ? [product.image] : [],
          price: product.unitPrice,
          wholesalePrice: product.bulkPrice,
          minimumOrderQuantity: product.minBulkQty,
          availableStock: product.stock,
          supplier: product.supplier,
          supplierId: product.supplierId,
          unit: product.unit,
          rating: product.rating,
          reviews: product.reviews,
          tags: product.tags,
          isDemo: false,
          isAvailable: true,
          moderationStatus: 'active',
        },
      },
      upsert: true,
    },
  }));
  const result = await Product.bulkWrite(operations, { ordered: true });
  console.log(`Catalog seed complete: ${products.length} source products; ${result.upsertedCount} inserted, ${result.modifiedCount} updated`);
} finally {
  await mongoose.disconnect();
}
