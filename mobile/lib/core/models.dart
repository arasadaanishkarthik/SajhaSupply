class AppUser {
  AppUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.phone = '',
    this.village = '',
    this.district = '',
    this.state = '',
    this.shopName = '',
    this.company = '',
    this.vehicleType = '',
    this.vehicleNumber = '',
    this.isEmailVerified = false,
    this.verificationStatus = 'verified',
    this.isSuspended = false,
    this.isDemo = false,
    this.avatar = 'SS',
  });

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
    id: (json['id'] ?? json['_id'] ?? '').toString(),
    name: json['name'] ?? '',
    email: json['email'] ?? '',
    role: json['role'] ?? 'shopkeeper',
    phone: json['phone'] ?? json['mobile'] ?? '',
    village: json['village'] ?? '',
    district: json['district'] ?? '',
    state: json['state'] ?? '',
    shopName: json['shopName'] ?? '',
    company: json['company'] ?? '',
    vehicleType: json['vehicleType'] ?? '',
    vehicleNumber: json['vehicleNumber'] ?? '',
    isEmailVerified: json['isEmailVerified'] == true,
    verificationStatus: json['verificationStatus'] ?? 'verified',
    isSuspended: json['isSuspended'] == true,
    isDemo: json['isDemo'] == true,
    avatar: json['avatar'] ?? 'SS',
  );

  final String id,
      name,
      email,
      role,
      phone,
      village,
      district,
      state,
      shopName,
      company,
      vehicleType,
      vehicleNumber,
      verificationStatus,
      avatar;
  final bool isEmailVerified, isSuspended, isDemo;
}

class DemoAccount {
  DemoAccount.fromJson(Map<String, dynamic> json)
    : role = json['role'] ?? 'shopkeeper',
      label = json['label'] ?? '',
      shortLabel = json['shortLabel'] ?? '',
      email = json['email'] ?? '',
      name = json['name'] ?? '',
      icon = json['icon'] ?? '👤',
      description = json['description'] ?? '';

  final String role, label, shortLabel, email, name, icon, description;
}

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
