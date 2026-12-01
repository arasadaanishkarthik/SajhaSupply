class DemoAccount {
  DemoAccount({
    required this.role,
    required this.name,
    required this.email,
    this.password = '',
    this.label = '',
    this.icon = '',
  });

  final String role;
  final String name;
  final String email;
  final String password;
  final String label;
  final String icon;

  String get displayLabel => label.isNotEmpty ? label : '$name ($role)';
  String get displayIcon => icon.isNotEmpty
      ? icon
      : switch (role) {
          'supplier' => '🏭',
          'delivery' => '🚛',
          'admin' => '⚙️',
          _ => '🏪',
        };

  factory DemoAccount.fromJson(Map<String, dynamic> j) => DemoAccount(
    role: (j['role'] ?? 'shopkeeper').toString(),
    name: (j['name'] ?? j['label'] ?? '').toString(),
    email: (j['email'] ?? '').toString(),
    password: (j['password'] ?? '').toString(),
    label: (j['label'] ?? j['name'] ?? '').toString(),
    icon: (j['icon'] ?? '').toString(),
  );
}

class ProductBulkTier {
  ProductBulkTier({required this.minQty, required this.price});

  final int minQty;
  final double price;

  factory ProductBulkTier.fromJson(Map<String, dynamic> j) => ProductBulkTier(
    minQty: (j['minQty'] as num?)?.toInt() ?? 1,
    price: (j['price'] as num?)?.toDouble() ?? 0,
  );

  Map<String, dynamic> toJson() => {'minQty': minQty, 'price': price};
}

class Product {
  Product({
    required this.id,
    required this.name,
    required this.category,
    required this.unit,
    required this.price,
    required this.wholesalePrice,
    required this.moq,
    required this.stock,
    this.lowStockThreshold = 10,
    this.supplierName = 'Verified Supplier',
    this.supplierId = '',
    this.supplierVillage = '',
    this.location = '',
    this.serviceVillages = const [],
    this.supplierRating = 0,
    this.description = '',
    this.image = '',
    this.bulkTiers = const [],
    this.isActive = true,
  });

  final String id;
  final String name;
  final String category;
  final String unit;
  final double price;
  final double wholesalePrice;
  final int moq;
  final int stock;
  final int lowStockThreshold;
  final String supplierName;
  final String supplierId;
  final String supplierVillage;
  final String location;
  final List<String> serviceVillages;
  final double supplierRating;
  final String description;
  final String image;
  final List<ProductBulkTier> bulkTiers;
  final bool isActive;

  bool get isLowStock => stock > 0 && stock <= lowStockThreshold;
  double get bulkPrice => wholesalePrice;
  int get minQty => moq;
  String get supplier => supplierName;

  double effectiveUnitPrice(int quantity) {
    if (bulkTiers.isNotEmpty) {
      final sorted = [...bulkTiers]
        ..sort((a, b) => b.minQty.compareTo(a.minQty));
      for (final tier in sorted) {
        if (quantity >= tier.minQty) return tier.price;
      }
    }
    if (quantity >= moq) return wholesalePrice;
    return price;
  }

  factory Product.fromJson(Map<String, dynamic> j) {
    final supplier = j['supplierId'];
    final tiers = (j['bulkTiers'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => ProductBulkTier.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    return Product(
      id: (j['_id'] ?? j['id'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      category: (j['category'] ?? 'General').toString(),
      unit: (j['unit'] ?? 'unit').toString(),
      price: (j['price'] as num?)?.toDouble() ?? 0,
      wholesalePrice:
          (j['wholesalePrice'] as num?)?.toDouble() ??
          (j['price'] as num?)?.toDouble() ??
          0,
      moq: ((j['minimumOrderQuantity'] ?? j['minBulkQty'] ?? j['moq']) as num?)
              ?.toInt() ??
          1,
      stock: ((j['availableStock'] ?? j['stock']) as num?)?.toInt() ?? 0,
      lowStockThreshold: (j['lowStockThreshold'] as num?)?.toInt() ?? 10,
      supplierName: supplier is Map
          ? (supplier['company'] ?? supplier['name'] ?? 'Supplier').toString()
          : (j['supplier'] ?? j['supplierName'] ?? 'Verified Supplier')
              .toString(),
      supplierId: supplier is Map
          ? (supplier['_id'] ?? '').toString()
          : (j['supplierUserId'] ?? supplier ?? '').toString(),
      supplierVillage: supplier is Map
          ? (supplier['village'] ?? '').toString()
          : (j['supplierVillage'] ?? j['location'] ?? '').toString(),
      location: (j['location'] ?? '').toString(),
      serviceVillages: (j['serviceVillages'] as List? ?? const [])
          .map((village) => village.toString())
          .toList(),
      supplierRating: supplier is Map
          ? (supplier['rating'] as num?)?.toDouble() ?? 0
          : 0,
      description: (j['description'] ?? '').toString(),
      image: (j['image'] ?? '').toString(),
      bulkTiers: tiers,
      isActive: j['isActive'] != false,
    );
  }
}

class CartItem {
  CartItem({required this.id, required this.product, required this.quantity});

  final String id;
  final Product product;
  final int quantity;

  double get unitPrice => product.effectiveUnitPrice(quantity);
  double get lineTotal => unitPrice * quantity;
  double get retailTotal => product.price * quantity;

  factory CartItem.fromJson(Map<String, dynamic> j) {
    final rawProduct = j['productId'];
    final Map<String, dynamic> productMap;
    if (rawProduct is Map) {
      productMap = Map<String, dynamic>.from(rawProduct);
    } else if (j['product'] is Map) {
      productMap = Map<String, dynamic>.from(j['product'] as Map);
    } else {
      // Backend presentCart() spreads product fields at root with string productId
      productMap = Map<String, dynamic>.from(j)
        ..['_id'] = (rawProduct ?? j['_id'] ?? j['id'] ?? '').toString();
    }
    return CartItem(
      id: (j['itemId'] ?? j['_id'] ?? j['id'] ?? '').toString(),
      product: Product.fromJson(productMap),
      quantity: (j['quantity'] as num?)?.toInt() ?? 1,
    );
  }
}

class CartSummary {
  CartSummary({
    required this.items,
    required this.totalRetail,
    required this.totalBulk,
    required this.savings,
    required this.totalItems,
    required this.qualifiesWholesale,
    this.moqIssues = const [],
  });

  final List<CartItem> items;
  final double totalRetail;
  final double totalBulk;
  final double savings;
  final int totalItems;
  final bool qualifiesWholesale;
  final List<Map<String, dynamic>> moqIssues;

  factory CartSummary.fromJson(Map<String, dynamic> j) {
    final items = (j['items'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => CartItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    return CartSummary(
      items: items,
      totalRetail: ((j['totalRetailAmount'] ?? j['totalRetail']) as num?)
              ?.toDouble() ??
          0,
      totalBulk:
          ((j['totalAmount'] ?? j['totalBulk']) as num?)?.toDouble() ?? 0,
      savings: ((j['totalSavings'] ?? j['savings']) as num?)?.toDouble() ?? 0,
      totalItems: (j['totalItems'] as num?)?.toInt() ?? items.length,
      qualifiesWholesale:
          j['validForCheckout'] == true || j['qualifiesWholesale'] == true,
      moqIssues: ((j['issues'] ?? j['moqIssues']) as List? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList(),
    );
  }
}

class AppUser {
  AppUser({
    required this.id,
    required this.name,
    required this.email,
    this.username = '',
    this.role,
    this.profileCompleted = true,
    this.accountStatus = 'active',
    this.preferredLanguage = 'en',
    this.village = '',
    this.phone = '',
    this.shopName = '',
    this.shopType = '',
    this.company = '',
    this.businessType = '',
    this.vehicleType = '',
    this.businessAddress = '',
    this.city = '',
    this.district = '',
    this.state = '',
    this.pinCode = '',
    this.gstNumber = '',
    this.productCategories = const [],
    this.profilePhotoUrl = '',
    this.verificationDocs = const [],
    this.emailVerified = true,
    this.isVerified = false,
    this.isSuspended = false,
    this.isDemo = false,
    this.rating = 0,
    this.reviewCount = 0,
  });

  final String id;
  final String name;
  final String email;
  final String username;
  final String? role;
  final bool profileCompleted;
  final String accountStatus;
  final String preferredLanguage;
  final String village;
  final String phone;
  final String shopName;
  final String shopType;
  final String company;
  final String businessType;
  final String vehicleType;
  final String businessAddress;
  final String city;
  final String district;
  final String state;
  final String pinCode;
  final String gstNumber;
  final List<String> productCategories;
  final String profilePhotoUrl;
  final List<String> verificationDocs;
  final bool emailVerified;
  final bool isVerified;
  final bool isSuspended;
  final bool isDemo;
  final double rating;
  final int reviewCount;

  String get effectiveRole => role ?? '';
  bool get isEmailVerified => emailVerified;

  bool get needsProfileCompletion =>
      !profileCompleted || role == null || role!.isEmpty;

  bool get isPendingApproval =>
      accountStatus == 'pending' ||
      accountStatus == 'pending_verification' ||
      ((role == 'supplier' || role == 'producer' || role == 'delivery') &&
          !isVerified &&
          accountStatus != 'active');

  bool get isBlocked =>
      isSuspended ||
      accountStatus == 'suspended' ||
      accountStatus == 'rejected';

  String get displaySubtitle {
    if (company.isNotEmpty) return company;
    if (shopName.isNotEmpty) return shopName;
    if (vehicleType.isNotEmpty) return vehicleType;
    return village.isNotEmpty ? village : email;
  }

  factory AppUser.fromJson(Map<String, dynamic> j) => AppUser(
    id: (j['_id'] ?? j['id'] ?? '').toString(),
    name: (j['name'] ?? '').toString(),
    email: (j['email'] ?? '').toString(),
    username: (j['username'] ?? '').toString(),
    role: j['role']?.toString(),
    profileCompleted: j['profileCompleted'] != false,
    accountStatus: (j['accountStatus'] ?? 'active').toString(),
    preferredLanguage: (j['preferredLanguage'] ?? 'en').toString(),
    village: (j['village'] ?? j['city'] ?? '').toString(),
    phone: (j['phone'] ?? '').toString(),
    shopName: (j['shopName'] ?? '').toString(),
    shopType: (j['shopType'] ?? '').toString(),
    company: (j['company'] ?? '').toString(),
    businessType: (j['businessType'] ?? '').toString(),
    vehicleType: (j['vehicleType'] ?? '').toString(),
    businessAddress: (j['address'] ?? j['businessAddress'] ?? '').toString(),
    city: (j['city'] ?? j['village'] ?? '').toString(),
    district: (j['district'] ?? '').toString(),
    state: (j['state'] ?? '').toString(),
    pinCode: (j['pinCode'] ?? '').toString(),
    gstNumber: (j['gstNumber'] ?? '').toString(),
    productCategories: (j['productCategories'] as List? ?? const [])
        .map((e) => e.toString())
        .toList(),
    profilePhotoUrl: (j['profilePhotoUrl'] ?? '').toString(),
    verificationDocs:
        ((j['verificationDocumentUrls'] ?? j['verificationDocs']) as List? ??
                const [])
            .map((e) => e.toString())
            .toList(),
    emailVerified: (j['isEmailVerified'] ?? j['emailVerified']) != false,
    isVerified:
        j['isVerified'] == true || j['verificationStatus'] == 'verified',
    isSuspended: j['isSuspended'] == true,
    isDemo: j['isDemo'] == true,
    rating: (j['rating'] as num?)?.toDouble() ?? 0,
    reviewCount: (j['reviewCount'] as num?)?.toInt() ?? 0,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'email': email,
    'username': username,
    'role': role,
    'profileCompleted': profileCompleted,
    'accountStatus': accountStatus,
    'preferredLanguage': preferredLanguage,
    'village': village,
    'phone': phone,
    'shopName': shopName,
    'shopType': shopType,
    'company': company,
    'businessType': businessType,
    'vehicleType': vehicleType,
    'businessAddress': businessAddress,
    'city': city,
    'district': district,
    'state': state,
    'pinCode': pinCode,
    'gstNumber': gstNumber,
    'productCategories': productCategories,
    'profilePhotoUrl': profilePhotoUrl,
    'verificationDocs': verificationDocs,
    'emailVerified': emailVerified,
    'isVerified': isVerified,
    'isSuspended': isSuspended,
    'isDemo': isDemo,
    'rating': rating,
    'reviewCount': reviewCount,
  };

  AppUser copyWith({
    String? name,
    String? username,
    String? role,
    bool? profileCompleted,
    String? accountStatus,
    String? preferredLanguage,
    String? village,
    String? phone,
    String? shopName,
    String? shopType,
    String? company,
    String? businessType,
    String? vehicleType,
    String? businessAddress,
    String? city,
    String? district,
    String? state,
    String? pinCode,
    String? gstNumber,
    List<String>? productCategories,
    String? profilePhotoUrl,
    List<String>? verificationDocs,
    bool? emailVerified,
    bool? isVerified,
    bool? isSuspended,
    bool? isDemo,
  }) {
    return AppUser(
      id: id,
      name: name ?? this.name,
      email: email,
      username: username ?? this.username,
      role: role ?? this.role,
      profileCompleted: profileCompleted ?? this.profileCompleted,
      accountStatus: accountStatus ?? this.accountStatus,
      preferredLanguage: preferredLanguage ?? this.preferredLanguage,
      village: village ?? this.village,
      phone: phone ?? this.phone,
      shopName: shopName ?? this.shopName,
      shopType: shopType ?? this.shopType,
      company: company ?? this.company,
      businessType: businessType ?? this.businessType,
      vehicleType: vehicleType ?? this.vehicleType,
      businessAddress: businessAddress ?? this.businessAddress,
      city: city ?? this.city,
      district: district ?? this.district,
      state: state ?? this.state,
      pinCode: pinCode ?? this.pinCode,
      gstNumber: gstNumber ?? this.gstNumber,
      productCategories: productCategories ?? this.productCategories,
      profilePhotoUrl: profilePhotoUrl ?? this.profilePhotoUrl,
      verificationDocs: verificationDocs ?? this.verificationDocs,
      emailVerified: emailVerified ?? this.emailVerified,
      isVerified: isVerified ?? this.isVerified,
      isSuspended: isSuspended ?? this.isSuspended,
      isDemo: isDemo ?? this.isDemo,
      rating: rating,
      reviewCount: reviewCount,
    );
  }
}
