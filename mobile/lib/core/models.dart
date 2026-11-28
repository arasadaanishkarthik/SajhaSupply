class Product {
  Product.fromJson(Map<String, dynamic> json)
    : id = (json['id'] ?? json['_id']).toString(),
      name = json['name'] ?? '',
      category = json['category'] ?? '',
      image = json['image'] ?? '',
      description = json['description'] ?? '',
      supplier = json['supplier'] ?? '',
      unit = json['unit'] ?? 'unit',
      price = (json['unitPrice'] ?? json['price'] ?? 0).toDouble(),
      bulkPrice = (json['bulkPrice'] ?? json['wholesalePrice'] ?? 0).toDouble(),
      stock = json['stock'] ?? json['availableStock'] ?? 0,
      minQty = json['minBulkQty'] ?? json['minimumOrderQuantity'] ?? 1;
  final String id, name, category, image, description, supplier, unit;
  final double price, bulkPrice;
  final int stock, minQty;
}

class CartItem {
  CartItem.fromJson(Map<String, dynamic> json)
    : itemId = json['itemId'] ?? '',
      productId = json['productId'] ?? json['id'] ?? '',
      product = Product.fromJson(Map<String, dynamic>.from(json)),
      quantity = json['quantity'] ?? json['qty'] ?? 1;
  final String itemId, productId;
  final Product product;
  final int quantity;
}
