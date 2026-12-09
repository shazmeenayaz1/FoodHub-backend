import Product from '../models/Product.js';

export async function adjustOrderInventory(quantities, reserve, session) {
  for (const [id, quantity] of quantities) {
    const filter = reserve ? { _id: id, stock: { $gte: quantity } } : { _id: id };
    const result = await Product.updateOne(
      filter, { $inc: { stock: reserve ? -quantity : quantity } }, { session },
    );
    if (reserve && result.matchedCount !== 1) {
      throw Object.assign(new Error('One or more items are out of stock. Refresh your cart.'), { status: 409 });
    }
  }
}
