import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/providers/locale_provider.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_repository.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool _saving = false;

  Future<void> _editProfile() async {
    final user = ref.read(currentUserProvider);
    if (user == null) return;
    final l10n = AppLocalizations.of(context)!;

    final nameCtrl = TextEditingController(text: user.name);
    final usernameCtrl = TextEditingController(text: user.username);
    final phoneCtrl = TextEditingController(text: user.phone);
    final villageCtrl = TextEditingController(text: user.village);
    final addressCtrl = TextEditingController(text: user.businessAddress);
    final gstCtrl = TextEditingController(text: user.gstNumber);

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('${l10n.edit} ${l10n.navProfile}'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: InputDecoration(labelText: l10n.fullName),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: usernameCtrl,
                decoration: InputDecoration(labelText: l10n.username),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: InputDecoration(labelText: l10n.mobileNumber),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: villageCtrl,
                decoration: InputDecoration(labelText: l10n.villageOrCity),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: addressCtrl,
                decoration: InputDecoration(labelText: l10n.address),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: gstCtrl,
                decoration: InputDecoration(labelText: l10n.gstOptional),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.save),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      setState(() => _saving = true);
      try {
        final payload = <String, dynamic>{
          'name': nameCtrl.text.trim(),
          if (usernameCtrl.text.trim().isNotEmpty)
            'username': usernameCtrl.text.trim().toLowerCase(),
          'phone': phoneCtrl.text.trim(),
          'village': villageCtrl.text.trim(),
          'city': villageCtrl.text.trim(),
          'businessAddress': addressCtrl.text.trim(),
          'gstNumber': gstCtrl.text.trim(),
        };
        if (user.isDemo) {
          ref.read(currentUserProvider.notifier).state = user.copyWith(
            name: payload['name'],
            username: payload['username'],
            phone: payload['phone'],
            village: payload['village'],
            city: payload['city'],
            businessAddress: payload['businessAddress'],
            gstNumber: payload['gstNumber'],
          );
        } else {
          final updated = await ref
              .read(authRepositoryProvider)
              .updateProfile(payload);
          ref.read(currentUserProvider.notifier).state = updated;
        }
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(const SnackBar(content: Text('Profile updated!')));
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      } finally {
        if (mounted) setState(() => _saving = false);
      }
    }

    nameCtrl.dispose();
    usernameCtrl.dispose();
    phoneCtrl.dispose();
    villageCtrl.dispose();
    addressCtrl.dispose();
    gstCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final user = ref.watch(currentUserProvider);
    final locale = ref.watch(localeProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.navProfile),
        actions: [
          if (user != null)
            IconButton(
              icon: const Icon(Icons.edit_outlined),
              onPressed: _saving ? null : _editProfile,
            ),
        ],
      ),
      body: user == null
          ? Center(
              child: FilledButton(
                onPressed: () => context.go('/login'),
                child: Text(l10n.login),
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 28,
                          backgroundColor: SajhaColors.forest,
                          backgroundImage: user.profilePhotoUrl.isNotEmpty
                              ? NetworkImage(
                                  resolveMediaUrl(user.profilePhotoUrl),
                                )
                              : null,
                          child: user.profilePhotoUrl.isEmpty
                              ? Text(
                                  user.name.isNotEmpty
                                      ? user.name[0].toUpperCase()
                                      : 'S',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 22,
                                    fontWeight: FontWeight.w800,
                                  ),
                                )
                              : null,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user.name,
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              if (user.username.isNotEmpty)
                                Text(
                                  '@${user.username}',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: SajhaColors.muted,
                                  ),
                                ),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 6,
                                children: [
                                  StatusBadge(
                                    status: 'confirmed',
                                    label: user.effectiveRole.toUpperCase(),
                                  ),
                                  StatusBadge(status: user.accountStatus),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Column(
                    children: [
                      _infoRow(
                        Icons.email_outlined,
                        l10n.emailAddress,
                        user.email,
                      ),
                      if (user.phone.isNotEmpty)
                        _infoRow(
                          Icons.phone_outlined,
                          l10n.mobileNumber,
                          user.phone,
                        ),
                      if (user.village.isNotEmpty)
                        _infoRow(
                          Icons.location_on_outlined,
                          l10n.villageOrCity,
                          user.village,
                        ),
                      if (user.displaySubtitle.isNotEmpty)
                        _infoRow(
                          Icons.store_outlined,
                          user.effectiveRole == 'supplier'
                              ? l10n.companyName
                              : l10n.shopName,
                          user.displaySubtitle,
                        ),
                      if (user.gstNumber.isNotEmpty)
                        _infoRow(
                          Icons.receipt_outlined,
                          l10n.gstOptional,
                          user.gstNumber,
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: ListTile(
                    leading: const Icon(
                      Icons.translate_rounded,
                      color: SajhaColors.forest,
                    ),
                    title: Text(l10n.preferredLanguage),
                    subtitle: Text(
                      supportedLanguageOptions
                          .firstWhere(
                            (o) => o.code == locale.languageCode,
                            orElse: () => supportedLanguageOptions.first,
                          )
                          .nativeName,
                    ),
                    trailing: DropdownButton<String>(
                      value: locale.languageCode,
                      underline: const SizedBox.shrink(),
                      items: supportedLanguageOptions
                          .map(
                            (o) => DropdownMenuItem(
                              value: o.code,
                              child: Text(o.nativeName),
                            ),
                          )
                          .toList(),
                      onChanged: (code) {
                        if (code != null) {
                          ref.read(localeProvider.notifier).setLocale(code);
                        }
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                ProfileSectionCard(
                  title: 'QUICK ACCESS',
                  children: [
                    ProfileMenuTile(
                      icon: Icons.favorite_outline,
                      title: 'Saved Favourites',
                      subtitle: 'Your bookmarked products & producers',
                      onTap: () => context.push('/favourites'),
                    ),
                    const Divider(height: 1),
                    ProfileMenuTile(
                      icon: Icons.support_agent_outlined,
                      title: 'Support Helpdesk',
                      subtitle: 'Submit or track support tickets',
                      onTap: () => context.push('/support-tickets'),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                OutlinedButton.icon(
                  onPressed: () async {
                    final ok = await showConfirmDialog(
                      context,
                      title: l10n.signOut,
                      message: l10n.signOutConfirm,
                      confirmLabel: l10n.signOut,
                    );
                    if (ok == true) {
                      await ref.read(authRepositoryProvider).logout();
                      ref.read(currentUserProvider.notifier).state = null;
                      if (context.mounted) context.go('/login');
                    }
                  },
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SajhaColors.danger,
                    side: const BorderSide(color: SajhaColors.danger),
                  ),
                  icon: const Icon(Icons.logout_rounded),
                  label: Text(l10n.signOut),
                ),
              ],
            ),
    );
  }

  Widget _infoRow(IconData icon, String title, String value) => ListTile(
    dense: true,
    leading: Icon(icon, color: SajhaColors.forest, size: 20),
    title: Text(
      title,
      style: const TextStyle(fontSize: 12, color: SajhaColors.muted),
    ),
    subtitle: Text(
      value,
      style: const TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: SajhaColors.ink,
      ),
    ),
  );
}
