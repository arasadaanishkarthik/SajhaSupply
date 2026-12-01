import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import 'auth_repository.dart';

class CompleteProfileScreen extends ConsumerStatefulWidget {
  const CompleteProfileScreen({super.key});

  @override
  ConsumerState<CompleteProfileScreen> createState() =>
      _CompleteProfileScreenState();
}

class _CompleteProfileScreenState extends ConsumerState<CompleteProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  String _role = 'shopkeeper';
  late final TextEditingController _name;
  late final TextEditingController _username;
  late final TextEditingController _phone;
  late final TextEditingController _businessName;
  late final TextEditingController _businessType;
  late final TextEditingController _address;
  late final TextEditingController _city;
  late final TextEditingController _district;
  late final TextEditingController _state;
  late final TextEditingController _pinCode;
  late final TextEditingController _gstNumber;

  final List<String> _selectedCategories = ['Grains & Pulses'];
  String _profilePhotoUrl = '';
  final List<String> _verificationDocs = [];

  Timer? _usernameDebounce;
  bool _checkingUsername = false;
  bool? _usernameAvailable;
  String? _usernameHint;

  bool _submitting = false;
  bool _uploadingMedia = false;

  static const _shopTypes = [
    'Kirana / General Store',
    'Supermarket / Mini-Mart',
    'Agri-Input Store',
    'Pharmacy / Medical',
    'Tea / Snacks Vendor',
  ];

  static const _supplierBusinessTypes = [
    'FMCG Distributor',
    'Manufacturer / Mill',
    'Wholesale Trader',
    'Agri Cooperative',
  ];

  static const _categories = [
    'Grains & Pulses',
    'Cooking Oil',
    'Dairy & Beverages',
    'Spices & Masalas',
    'Snacks & Biscuits',
    'Personal Care',
    'Cleaning & Household',
  ];

  @override
  void initState() {
    super.initState();
    final user = ref.read(currentUserProvider);
    _name = TextEditingController(text: user?.name ?? '');
    _username = TextEditingController(text: user?.username ?? '');
    _phone = TextEditingController(text: user?.phone ?? '');
    _businessName = TextEditingController(
      text: (user?.shopName.isNotEmpty ?? false)
          ? user!.shopName
          : (user?.company ?? ''),
    );
    _businessType = TextEditingController(
      text: (user?.shopType.isNotEmpty ?? false)
          ? user!.shopType
          : _shopTypes.first,
    );
    _address = TextEditingController(text: user?.businessAddress ?? '');
    _city = TextEditingController(
      text: (user?.city.isNotEmpty ?? false)
          ? user!.city
          : (user?.village ?? ''),
    );
    _district = TextEditingController(text: user?.district ?? '');
    _state = TextEditingController(text: user?.state ?? '');
    _pinCode = TextEditingController(text: user?.pinCode ?? '');
    _gstNumber = TextEditingController(text: user?.gstNumber ?? '');
    if (user?.profilePhotoUrl.isNotEmpty ?? false) {
      _profilePhotoUrl = user!.profilePhotoUrl;
    }
  }

  @override
  void dispose() {
    _usernameDebounce?.cancel();
    _name.dispose();
    _username.dispose();
    _phone.dispose();
    _businessName.dispose();
    _businessType.dispose();
    _address.dispose();
    _city.dispose();
    _district.dispose();
    _state.dispose();
    _pinCode.dispose();
    _gstNumber.dispose();
    super.dispose();
  }

  void _onUsernameChanged(String raw) {
    _usernameDebounce?.cancel();
    final clean = raw.trim().toLowerCase();
    if (clean.isEmpty) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = null;
        _usernameHint = null;
      });
      return;
    }
    if (!RegExp(r'^[a-z0-9_]{3,24}$').hasMatch(clean)) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = false;
        _usernameHint = '3–24 lowercase letters, digits, or _';
      });
      return;
    }

    setState(() => _checkingUsername = true);
    _usernameDebounce = Timer(const Duration(milliseconds: 350), () async {
      try {
        final data = await ref
            .read(authRepositoryProvider)
            .checkUsernameAvailability(clean);
        if (!mounted) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = data['available'] == true;
          _usernameHint = data['available'] == true
              ? 'Username available'
              : 'Already taken';
        });
      } catch (e) {
        if (!mounted) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = null;
          _usernameHint = null;
        });
      }
    });
  }

  Future<void> _pickAndUpload(String kind) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 85,
      );
      if (picked == null) return;
      setState(() => _uploadingMedia = true);
      final url = await ref
          .read(authRepositoryProvider)
          .uploadOnboardingMedia(picked.path, kind);
      if (!mounted) return;
      setState(() {
        if (kind == 'profile') {
          _profilePhotoUrl = url;
        } else if (url.isNotEmpty) {
          _verificationDocs.add(url);
        }
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _uploadingMedia = false);
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_usernameAvailable == false) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please choose an available username.')),
      );
      return;
    }
    setState(() => _submitting = true);
    try {
      final isSupplier = _role == 'supplier';
      final payload = <String, dynamic>{
        'role': _role,
        'name': _name.text.trim(),
        if (_username.text.trim().isNotEmpty)
          'username': _username.text.trim().toLowerCase(),
        'phone': _phone.text.trim(),
        'address': _address.text.trim(),
        'city': _city.text.trim(),
        'village': _city.text.trim(),
        'district': _district.text.trim(),
        'state': _state.text.trim(),
        'pinCode': _pinCode.text.trim(),
        if (_gstNumber.text.trim().isNotEmpty)
          'gstNumber': _gstNumber.text.trim(),
        if (isSupplier) ...{
          'company': _businessName.text.trim(),
          'businessType': _businessType.text.trim(),
          'productCategories': _selectedCategories,
          if (_verificationDocs.isNotEmpty)
            'verificationDocumentUrls': _verificationDocs,
        } else ...{
          'shopName': _businessName.text.trim(),
          'shopType': _businessType.text.trim(),
          if (_profilePhotoUrl.isNotEmpty) 'profilePhotoUrl': _profilePhotoUrl,
        },
      };

      final updated = await ref
          .read(authRepositoryProvider)
          .completeProfile(payload);
      ref.read(currentUserProvider.notifier).state = updated;
      if (mounted) {
        context.go(routeForUser(updated));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final user = ref.watch(currentUserProvider);
    final isSupplier = _role == 'supplier';
    final businessTypeOptions = isSupplier
        ? _supplierBusinessTypes
        : _shopTypes;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.completeProfileTitle),
        actions: [
          const LanguagePickerButton(),
          IconButton(
            tooltip: l10n.signOut,
            icon: const Icon(Icons.logout_rounded),
            onPressed: () async {
              await ref.read(authRepositoryProvider).logout();
              ref.read(currentUserProvider.notifier).state = null;
              if (context.mounted) context.go('/login');
            },
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (user != null)
                      Card(
                        child: ListTile(
                          leading: CircleAvatar(
                            backgroundColor: SajhaColors.softMint,
                            child: const Icon(
                              Icons.verified_user_rounded,
                              color: SajhaColors.forest,
                            ),
                          ),
                          title: Text(
                            user.name.isNotEmpty ? user.name : user.email,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(user.email),
                        ),
                      ),
                    const SizedBox(height: 16),
                    Text(
                      l10n.chooseRoleTitle,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: _RoleOptionCard(
                            title: l10n.roleShopkeeper,
                            description: l10n.shopkeeperRoleDesc,
                            icon: Icons.storefront_rounded,
                            selected: !isSupplier,
                            onTap: () => setState(() {
                              _role = 'shopkeeper';
                              _businessType.text = _shopTypes.first;
                            }),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _RoleOptionCard(
                            title: l10n.roleSupplier,
                            description: l10n.supplierRoleDesc,
                            icon: Icons.factory_rounded,
                            selected: isSupplier,
                            onTap: () => setState(() {
                              _role = 'supplier';
                              _businessType.text = _supplierBusinessTypes.first;
                            }),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    TextFormField(
                      controller: _name,
                      decoration: InputDecoration(labelText: l10n.fullName),
                      validator: (v) =>
                          (v == null || v.trim().isEmpty) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _username,
                      onChanged: _onUsernameChanged,
                      decoration: InputDecoration(
                        labelText: '${l10n.username} (Optional)',
                        helperText: _checkingUsername
                            ? 'Checking availability...'
                            : _usernameHint,
                        helperStyle: TextStyle(
                          color: _usernameAvailable == true
                              ? SajhaColors.forest
                              : _usernameAvailable == false
                              ? SajhaColors.danger
                              : SajhaColors.muted,
                        ),
                        suffixIcon: _checkingUsername
                            ? const Padding(
                                padding: EdgeInsets.all(12),
                                child: SizedBox.square(
                                  dimension: 16,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                ),
                              )
                            : _usernameAvailable == null
                            ? null
                            : Icon(
                                _usernameAvailable!
                                    ? Icons.check_circle_rounded
                                    : Icons.cancel_rounded,
                                color: _usernameAvailable!
                                    ? SajhaColors.forest
                                    : SajhaColors.danger,
                              ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _phone,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(labelText: l10n.mobileNumber),
                      validator: (v) => (v == null || v.trim().length < 7)
                          ? 'Required'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _businessName,
                      decoration: InputDecoration(
                        labelText: isSupplier
                            ? l10n.companyName
                            : l10n.shopName,
                      ),
                      validator: (v) =>
                          (v == null || v.trim().isEmpty) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue:
                          businessTypeOptions.contains(_businessType.text)
                          ? _businessType.text
                          : businessTypeOptions.first,
                      decoration: InputDecoration(
                        labelText: isSupplier
                            ? l10n.businessType
                            : l10n.shopType,
                      ),
                      items: businessTypeOptions
                          .map(
                            (t) => DropdownMenuItem(value: t, child: Text(t)),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) _businessType.text = v;
                      },
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _address,
                      decoration: InputDecoration(labelText: l10n.address),
                      validator: (v) =>
                          (v == null || v.trim().isEmpty) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _city,
                            decoration: InputDecoration(
                              labelText: l10n.villageOrCity,
                            ),
                            validator: (v) => (v == null || v.trim().isEmpty)
                                ? 'Required'
                                : null,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextFormField(
                            controller: _district,
                            decoration: InputDecoration(
                              labelText: l10n.district,
                            ),
                            validator: (v) => (v == null || v.trim().isEmpty)
                                ? 'Required'
                                : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _state,
                            decoration: InputDecoration(
                              labelText: l10n.stateLabel,
                            ),
                            validator: (v) => (v == null || v.trim().isEmpty)
                                ? 'Required'
                                : null,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextFormField(
                            controller: _pinCode,
                            keyboardType: TextInputType.number,
                            decoration: InputDecoration(
                              labelText: l10n.pinCode,
                            ),
                            validator: (v) => (v == null || v.trim().length < 5)
                                ? 'Valid PIN required'
                                : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _gstNumber,
                      decoration: InputDecoration(labelText: l10n.gstOptional),
                    ),
                    if (isSupplier) ...[
                      const SizedBox(height: 16),
                      Text(
                        l10n.productCategories,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _categories.map((cat) {
                          final active = _selectedCategories.contains(cat);
                          return FilterChip(
                            label: Text(cat),
                            selected: active,
                            onSelected: (selected) {
                              setState(() {
                                if (selected) {
                                  _selectedCategories.add(cat);
                                } else if (_selectedCategories.length > 1) {
                                  _selectedCategories.remove(cat);
                                }
                              });
                            },
                          );
                        }).toList(),
                      ),
                    ],
                    const SizedBox(height: 16),
                    OutlinedButton.icon(
                      onPressed: _uploadingMedia
                          ? null
                          : () =>
                                _pickAndUpload(isSupplier ? 'docs' : 'profile'),
                      icon: Icon(
                        isSupplier
                            ? Icons.upload_file_rounded
                            : Icons.add_a_photo_rounded,
                      ),
                      label: Text(
                        _uploadingMedia
                            ? l10n.loading
                            : (isSupplier
                                  ? '${l10n.uploadDocs} (${_verificationDocs.length})'
                                  : (_profilePhotoUrl.isNotEmpty
                                        ? 'Photo Uploaded ✓'
                                        : l10n.uploadPhoto)),
                      ),
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: _submitting ? null : _submit,
                      child: _submitting
                          ? const SizedBox.square(
                              dimension: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(
                              isSupplier
                                  ? l10n.submitForApproval
                                  : l10n.finishSetup,
                            ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _RoleOptionCard extends StatelessWidget {
  const _RoleOptionCard({
    required this.title,
    required this.description,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String description;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected ? SajhaColors.softMint : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: selected ? SajhaColors.forest : SajhaColors.border,
            width: selected ? 2 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              icon,
              color: selected ? SajhaColors.forest : SajhaColors.muted,
            ),
            const SizedBox(height: 8),
            Text(
              title,
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
            ),
            const SizedBox(height: 4),
            Text(
              description,
              style: const TextStyle(
                color: SajhaColors.muted,
                fontSize: 11.5,
                height: 1.35,
              ),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}
